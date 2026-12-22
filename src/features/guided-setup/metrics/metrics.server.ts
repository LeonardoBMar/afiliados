import "server-only";
import { z } from "zod";
import {
  createGuidedMetrics,
  guidedMetricsEventSchema,
  guidedMetricsPeriodSchema,
  guidedMetricsSummarySchema,
} from "./metrics";
import type { GuidedMetricsSummary } from "./metrics";

const scope = z.uuidv4();
const inputSchema = z.union([
  z.strictObject({ scope, event: guidedMetricsEventSchema }),
  z.strictObject({ scope, period: guidedMetricsPeriodSchema }),
]);
const simulations = new Map<string, ReturnType<typeof createGuidedMetrics>>();
// Um único temporizador para todas as sessões, inclusive abas já fechadas.
let timer: ReturnType<typeof setTimeout> | undefined;
function scheduleCleanup() {
  if (timer) clearTimeout(timer);
  if (!simulations.size) return;
  const now = Date.now();
  // Verificar também a virada do dia em Brasília (UTC−3) para os agregados.
  const midnight = new Date(now);
  midnight.setUTCHours(3, 0, 0, 0);
  if (midnight.getTime() <= now) midnight.setUTCDate(midnight.getUTCDate() + 1);
  const deadline = Math.min(
    midnight.getTime(),
    ...Array.from(simulations.values(), (s) => s.nextCompactionAt()),
  );
  timer = setTimeout(
    () => {
      for (const [key, simulation] of simulations) {
        const { individual, days } = simulation.cleanup();
        if (!individual && !days) simulations.delete(key);
      }
      scheduleCleanup();
    },
    Math.max(1, deadline - now),
  );
  timer.unref();
}

export function handleSimulation(
  raw: unknown,
):
  | { readonly status: "accepted" }
  | { readonly status: "invalid" }
  | { readonly status: "summary"; readonly data: GuidedMetricsSummary } {
  const parsed = inputSchema.safeParse(raw);
  if (!parsed.success) return { status: "invalid" };
  const input = parsed.data;
  const simulation =
    simulations.get(input.scope) ??
    createGuidedMetrics({ now: () => new Date() });
  if ("period" in input)
    return {
      status: "summary",
      data: guidedMetricsSummarySchema.parse(
        simulation.summarize(input.period),
      ),
    };
  const accepted = simulation.record(input.event);
  if (accepted && !simulations.has(input.scope)) {
    if (simulations.size >= 256) {
      const oldest = simulations.keys().next().value;
      if (oldest) simulations.delete(oldest);
    }
    simulations.set(input.scope, simulation);
  }
  if (accepted && input.event.type === "started") scheduleCleanup();
  return { status: "accepted" };
}

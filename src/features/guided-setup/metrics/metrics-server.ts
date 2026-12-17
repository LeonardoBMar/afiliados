import "server-only";
import { z } from "zod";
import {
  createGuidedMetrics,
  guidedMetricsEventSchema,
  guidedMetricsPeriodSchema,
  guidedMetricsSummarySchema,
} from "./metrics";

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

const headers = { "Cache-Control": "no-store" };
export function handleSimulation(raw: unknown) {
  const parsed = inputSchema.safeParse(raw);
  if (!parsed.success) return new Response(null, { status: 400, headers });
  const input = parsed.data;
  const simulation =
    simulations.get(input.scope) ??
    createGuidedMetrics({ now: () => new Date() });
  if ("period" in input)
    return Response.json(
      guidedMetricsSummarySchema.parse(simulation.summarize(input.period)),
      { headers },
    );
  const accepted = simulation.record(input.event);
  if (accepted && !simulations.has(input.scope)) {
    if (simulations.size >= 256) {
      const oldest = simulations.keys().next().value;
      if (oldest) simulations.delete(oldest);
    }
    simulations.set(input.scope, simulation);
  }
  if (accepted && input.event.type === "started") scheduleCleanup();
  return new Response(null, { status: 204, headers });
}

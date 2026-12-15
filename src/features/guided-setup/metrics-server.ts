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
  return new Response(null, { status: 204, headers });
}

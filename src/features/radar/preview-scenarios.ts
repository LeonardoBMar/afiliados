import { z } from "zod";

export const radarScenarioSchema = z.enum([
  "full-radar",
  "empty-radar",
  "partial-radar",
  "expired",
  "failure",
  "slow-response",
  "missing-image",
  "price-change",
]);
export type RadarScenario = z.infer<typeof radarScenarioSchema>;

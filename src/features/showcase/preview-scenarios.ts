import { z } from "zod";

export const showcaseScenarioSchema = z.enum([
  "full-showcase",
  "two-builds",
  "unknown-methodology",
  "single-build",
  "over-budget",
  "unavailable",
  "expired",
  "empty",
  "missing-image",
  "slow-response",
  "failure",
]);
export type ShowcaseScenario = z.infer<typeof showcaseScenarioSchema>;

import { z } from "zod";

export const recommendationPreviewScenarioSchema = z.enum([
  "available",
  "empty",
  "expired",
  "out-of-stock",
  "torre-a-sem-estoque",
  "price-change",
  "withdrawn",
  "failure",
  "composicao-detalhada",
  "evidencias",
]);
export type Scenario = z.infer<typeof recommendationPreviewScenarioSchema>;

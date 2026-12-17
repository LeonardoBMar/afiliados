import { z } from "zod";

export const recommendationPreviewScenarioSchema = z.enum([
  "available",
  "single-build",
  "empty",
  "expired",
  "out-of-stock",
  "torre-a-sem-estoque",
  "price-change",
  "withdrawn",
  "failure",
  "composicao-detalhada",
  "evidencias",
  "comparacao-ofertas",
]);
export type Scenario = z.infer<typeof recommendationPreviewScenarioSchema>;

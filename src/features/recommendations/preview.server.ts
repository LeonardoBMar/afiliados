import "server-only";

import { isDevelopment } from "@/lib/env/server";
import { developmentCatalog } from "@/server/catalog/development-source";
import { recommendationPreviewScenarioSchema } from "./preview-scenarios";
import { createRecommendationQuery } from "./queries";
import type { Scenario } from "./preview-scenarios";
import type { Recommendation } from "./schemas";
import type { CatalogProvider } from "@/server/catalog/development-source";

export async function previewRecommendation(
  input: unknown,
  scenario: Scenario = "available",
  source: CatalogProvider = developmentCatalog,
): Promise<Recommendation> {
  if (!isDevelopment)
    throw new Error("Simulações disponíveis apenas em desenvolvimento.");
  const { load, clock } = source({
    journey: "recommendation",
    scenario: recommendationPreviewScenarioSchema.parse(scenario),
  });
  return createRecommendationQuery(load, clock)(input);
}

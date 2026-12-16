import "server-only";

import { isDevelopment } from "../../lib/env/server";
import {
  developmentCatalog,
  type CatalogProvider,
} from "@/server/catalog/development-source";
import { createRecommendationQuery } from "./queries";
import {
  recommendationPreviewScenarioSchema,
  type Scenario,
} from "./preview-scenarios";

export async function previewRecommendation(
  input: unknown,
  scenario: Scenario = "available",
  source: CatalogProvider = developmentCatalog,
) {
  if (!isDevelopment)
    throw new Error("Simulações disponíveis apenas em desenvolvimento.");
  const { load, clock } = source({
    journey: "recommendation",
    scenario: recommendationPreviewScenarioSchema.parse(scenario),
  });
  return createRecommendationQuery(load, clock)(input);
}

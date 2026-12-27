import { createRecommendationQuery } from "@/features/recommendations/queries";
import {
  catalogClock,
  createCatalog,
  createDetailedCompositionCatalog,
  createOfferComparisonCatalog,
  expiredAtBoundary,
  isGamingProfile,
} from "./catalog";
import { createShowcaseCatalog } from "./showcase";
import type { Scenario } from "@/features/recommendations/preview-scenarios";

const outOfStockModels: Partial<Record<Scenario, string>> = {
  "torre-a-sem-estoque": "cpu",
  "out-of-stock": "memory",
};

export function createMockRecommendationCatalog(
  scenario: Scenario = "available",
) {
  if (scenario === "single-build") return createShowcaseCatalog(scenario);
  if (scenario === "empty" || scenario === "failure")
    return createCatalog(scenario);
  if (scenario === "composicao-detalhada")
    return createDetailedCompositionCatalog();
  if (scenario === "comparacao-ofertas") return createOfferComparisonCatalog();
  const catalog = createCatalog();
  if (scenario === "evidencias")
    catalog.configurations.forEach(({ id, profiles }) => {
      for (const profile of profiles) {
        if (!isGamingProfile(profile)) continue;
        if (id === "torre-c") delete profile.benchmark;
        if (id !== "torre-a" || !profile.benchmark) continue;
        profile.benchmark.fps = 140;
        delete profile.benchmark.metric;
      }
    });
  catalog.offers.forEach((offer) => {
    if (scenario === "expired") offer.checkedAt = expiredAtBoundary;
    if (offer.modelId === outOfStockModels[scenario]) offer.inStock = false;
    if (scenario === "price-change" && offer.id === "oferta-cpu")
      offer.active = false;
  });
  if (scenario === "withdrawn")
    for (const tower of catalog.configurations) tower.status = "archived";
  return catalog;
}

export function createMockQuery(scenario: Scenario = "available") {
  return createRecommendationQuery(
    async () => createMockRecommendationCatalog(scenario),
    catalogClock,
  );
}

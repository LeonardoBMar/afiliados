import { createRecommendationQuery } from "../features/recommendations/queries";
import {
  createCatalog,
  createDetailedCompositionCatalog,
  createOfferComparisonCatalog,
  expiredAtBoundary,
  catalogClock,
} from "./catalog";

import type { Scenario } from "../features/recommendations/preview-scenarios";

export function createMockRecommendationCatalog(
  scenario: Scenario = "available",
) {
  if (scenario === "empty" || scenario === "failure")
    return createCatalog(scenario);
  if (scenario === "composicao-detalhada")
    return createDetailedCompositionCatalog();
  if (scenario === "comparacao-ofertas") return createOfferComparisonCatalog();
  const catalog = createCatalog();
  if (scenario === "evidencias") {
    for (const tower of catalog.configurations) {
      for (const profile of tower.profiles) {
        if (tower.id === "torre-a" && profile.benchmark) {
          profile.benchmark.fps = 140;
          delete profile.benchmark.metric;
        }
        if (tower.id === "torre-c") delete profile.benchmark;
      }
    }
  }
  for (const offer of catalog.offers) {
    if (scenario === "expired") offer.checkedAt = expiredAtBoundary;
    if (scenario === "torre-a-sem-estoque" && offer.modelId === "cpu")
      offer.inStock = false;
    if (scenario === "out-of-stock" && offer.modelId === "memory")
      offer.inStock = false;
    if (scenario === "price-change" && offer.id === "oferta-cpu")
      offer.active = false;
  }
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

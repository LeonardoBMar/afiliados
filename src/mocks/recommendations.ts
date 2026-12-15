import { createRecommendationQuery } from "../features/recommendations/queries";
import {
  createCatalog,
  createDetailedCompositionCatalog,
  expiredAtBoundary,
  catalogClock,
} from "./catalog";

export const scenarios = [
  "available",
  "empty",
  "expired",
  "out-of-stock",
  "price-change",
  "withdrawn",
  "failure",
  "composicao-detalhada",
] as const;
export type Scenario = (typeof scenarios)[number];

export function createMockQuery(scenario: Scenario = "available") {
  return createRecommendationQuery(async () => {
    if (scenario === "empty" || scenario === "failure")
      return createCatalog(scenario);
    if (scenario === "composicao-detalhada")
      return createDetailedCompositionCatalog();
    const catalog = createCatalog();
    for (const offer of catalog.offers) {
      if (scenario === "expired") offer.checkedAt = expiredAtBoundary;
      if (scenario === "out-of-stock" && offer.modelId === "memory")
        offer.inStock = false;
      if (scenario === "price-change" && offer.id === "oferta-cpu")
        offer.active = false;
    }
    if (scenario === "withdrawn")
      for (const tower of catalog.configurations) tower.status = "archived";
    return catalog;
  }, catalogClock);
}

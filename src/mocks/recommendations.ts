import { createRecommendationQuery } from "../features/recommendations/queries";
import { createCatalog, expiredAtBoundary, referenceTime } from "./catalog";

export const scenarios = [
  "available",
  "empty",
  "expired",
  "out-of-stock",
  "price-change",
  "withdrawn",
  "failure",
] as const;
export type Scenario = (typeof scenarios)[number];

export function createMockQuery(scenario: Scenario = "available") {
  return createRecommendationQuery(
    async () => {
      if (scenario === "failure")
        throw new Error("Falha simulada na leitura do catálogo");
      if (scenario === "empty")
        return { stores: [], models: [], offers: [], configurations: [] };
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
    },
    () => new Date(referenceTime),
  );
}

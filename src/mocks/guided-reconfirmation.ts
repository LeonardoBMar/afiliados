import { catalogClock, expiredAtBoundary } from "./catalog";
import {
  confirmOfferObservation,
  observedConditions,
} from "../features/catalog/offer-observation";
import { createMockRecommendationCatalog } from "./recommendations";
import { recommendationPreviewScenarioSchema } from "../features/recommendations/preview-scenarios";
import type { GuidedDemoScenario } from "../features/guided-setup/schemas";

function usesExpirationBoundary(scenario: GuidedDemoScenario) {
  return (
    scenario === "offer-expires-on-exit" ||
    scenario === "offer-before-expiry-on-exit"
  );
}

export function guidedDemoClock(
  scenario: GuidedDemoScenario,
  stage: "initial" | "exit",
) {
  const now = catalogClock();
  if (scenario === "offer-expires-on-exit" && stage === "exit") return now;
  if (scenario === "promotion-ends-on-exit" && stage === "initial")
    return new Date(now.getTime() - 1);
  if (usesExpirationBoundary(scenario)) return new Date(now.getTime() - 1);
  return now;
}

export function createGuidedDemoCatalog(
  scenario: GuidedDemoScenario,
  stage: "initial" | "exit",
) {
  const catalog = createMockRecommendationCatalog(
    recommendationPreviewScenarioSchema.catch("available").parse(scenario),
  );
  if (usesExpirationBoundary(scenario)) {
    const cpu = catalog.offers.find(({ id }) => id === "oferta-cpu");
    const alternative = catalog.offers.find(({ id }) => id === "alternativa");
    const cpuB = catalog.offers.find(({ id }) => id === "oferta-cpu-b");
    if (!cpu || !alternative || !cpuB)
      throw new Error("Ofertas de processador ausentes na demonstração.");
    cpu.checkedAt = expiredAtBoundary;
    alternative.active = false;
    // A Torre B passa a ser a mais barata completa quando a Torre A perde o processador.
    cpuB.pixCents = 41000;
  }
  if (stage === "initial" && scenario !== "promotion-ends-on-exit")
    return catalog;

  const memoryIndex = catalog.offers.findIndex(
    ({ id }) => id === "oferta-memory",
  );
  const memory = catalog.offers[memoryIndex];
  if (!memory) throw new Error("Oferta de memória ausente na demonstração.");
  if (scenario === "promotion-ends-on-exit") {
    catalog.offers.push({
      ...memory,
      id: "memoria-sem-promocao",
      storeId: "loja-b",
      url: "https://loja-b.example/memoria",
      pixCents: 57000,
    });
    memory.promotionEndsAt = catalogClock().toISOString();
  }
  if (stage === "initial") return catalog;
  switch (scenario) {
    case "price-increases-on-exit":
      memory.pixCents += 1000;
      break;
    case "price-decreases-on-exit":
      memory.pixCents -= 1000;
      break;
    case "same-price-new-store":
      memory.storeId = "loja-b";
      break;
    case "destination-changes-on-exit":
      memory.url += "-novo";
      break;
    case "affiliate-status-changes":
      memory.affiliate = true;
      break;
    case "offer-renewed-on-exit": {
      const conditions = observedConditions.strip().parse(memory);
      catalog.offers[memoryIndex] = confirmOfferObservation(
        memory,
        {
          ...conditions,
          observationId: "conferencia-memoria-1430",
          authorized: true,
          origin: "manual",
          confirmedBy: "editor-1",
          checkedAt: "2026-12-13T14:30:00Z",
        },
        catalogClock().getTime(),
      );
      break;
    }
    case "cheaper-unselected-offer":
      catalog.offers.push({
        ...memory,
        id: "memoria-mais-barata",
        pixCents: 54000,
        storeId: "loja-b",
        url: "https://loja-b.example/memory",
      });
      break;
    case "configuration-withdrawn": {
      const tower = catalog.configurations.find(({ id }) => id === "torre-a");
      const cpu = catalog.offers.find(({ id }) => id === "oferta-cpu-b");
      if (!tower || !cpu)
        throw new Error("Torres A e B ausentes na demonstração.");
      tower.status = "archived";
      cpu.pixCents = 37000;
      break;
    }
    case "all-configurations-withdrawn":
      for (const tower of catalog.configurations) tower.status = "archived";
      break;
  }
  return catalog;
}

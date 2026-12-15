import { catalogClock, expiredAtBoundary } from "./catalog";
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
  if (stage === "initial") return catalog;

  const memory = catalog.offers.find(({ id }) => id === "oferta-memory");
  if (!memory) throw new Error("Oferta de memória ausente na demonstração.");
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
    case "offer-renewed-on-exit":
      memory.checkedAt = "2026-12-13T14:30:00Z";
      break;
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

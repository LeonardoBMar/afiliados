import {
  confirmOfferObservation,
  observedConditionsSchema,
} from "@/features/catalog/offer-observation";
import { storeIdSchema } from "@/features/catalog/sellers";
import { recommendationPreviewScenarioSchema } from "@/features/recommendations/preview-scenarios";
import { expiredAtBoundary } from "./catalog";
import { catalogClock, usesExpirationBoundary } from "./catalog-clock";
import { createMockRecommendationCatalog } from "./recommendations";
import type { Offer } from "@/features/catalog/schemas";
import type { GuidedDemoScenario } from "@/features/guided-setup/schemas";

function prepareExpiration(offers: Offer[]) {
  const cpu = offers.find(({ id }) => id === "oferta-cpu");
  const alternative = offers.find(({ id }) => id === "alternativa");
  const cpuB = offers.find(({ id }) => id === "oferta-cpu-b");
  if (!cpu || !alternative || !cpuB)
    throw new Error("Ofertas de processador ausentes na demonstração.");
  cpu.checkedAt = expiredAtBoundary;
  alternative.active = false;
  // A Torre B passa a ser a mais barata completa quando a Torre A perde o processador.
  cpuB.pixCents = 41_000;
}

function applyMemoryScenario(offers: Offer[], scenario: GuidedDemoScenario) {
  const index = offers.findIndex(({ id }) => id === "oferta-memory");
  const memory = offers[index];
  if (!memory) throw new Error("Oferta de memória ausente na demonstração.");

  if (scenario === "price-increases-on-exit") memory.pixCents += 1000;
  else if (scenario === "price-decreases-on-exit") memory.pixCents -= 1000;
  else if (scenario === "same-price-new-store")
    memory.storeId = storeIdSchema.parse("loja-b");
  else if (scenario === "destination-changes-on-exit") memory.url += "-novo";
  else if (scenario === "affiliate-status-changes") memory.affiliate = true;
  else if (scenario === "offer-renewed-on-exit") {
    offers[index] = confirmOfferObservation(
      memory,
      {
        ...observedConditionsSchema.strip().parse(memory),
        observationId: "conferencia-memoria-1430",
        authorized: true,
        origin: "manual",
        confirmedBy: "editor-1",
        checkedAt: "2026-12-13T14:30:00Z",
      },
      catalogClock().getTime(),
    );
  } else addMemoryAlternative(offers, memory, scenario);
}

function addMemoryAlternative(
  offers: Offer[],
  memory: Offer,
  scenario: GuidedDemoScenario,
) {
  const cheaper = scenario === "cheaper-unselected-offer";
  if (
    !cheaper &&
    scenario !== "promotion-ends-on-exit" &&
    scenario !== "comparar-compras" &&
    scenario !== "stock-lost-on-exit"
  )
    return;
  const alternative = {
    ...memory,
    id: cheaper ? "memoria-mais-barata" : "memoria-sem-promocao",
    storeId: storeIdSchema.parse("loja-b"),
    url: cheaper
      ? "https://loja-b.example/memory"
      : "https://loja-b.example/memoria",
    pixCents: cheaper ? 54_000 : 57_000,
  };
  if (scenario === "stock-lost-on-exit") memory.inStock = false;
  if (scenario === "promotion-ends-on-exit")
    memory.promotionEndsAt = catalogClock().toISOString();
  offers.push(alternative);
}

export function createGuidedDemoCatalog(
  scenario: GuidedDemoScenario,
  stage: "initial" | "exit",
) {
  const catalog = createMockRecommendationCatalog(
    recommendationPreviewScenarioSchema.catch("available").parse(scenario),
  );
  const { offers } = catalog;
  if (scenario === "comparar-compras") {
    const cpu = offers.find((entry) => entry.id === "oferta-cpu-b");
    if (!cpu) throw new Error("CPU ausente na comparação.");
    cpu.pixCents = 10_000;
    if (stage === "initial") applyMemoryScenario(offers, scenario);
  }
  if (usesExpirationBoundary(scenario)) prepareExpiration(offers);
  if (stage === "initial" && scenario !== "promotion-ends-on-exit")
    return catalog;

  applyExitScenario(catalog, scenario);
  return catalog;
}

function applyExitScenario(
  {
    offers,
    configurations,
  }: ReturnType<typeof createMockRecommendationCatalog>,
  scenario: GuidedDemoScenario,
) {
  applyMemoryScenario(offers, scenario);
  if (scenario === "configuration-withdrawn") {
    const tower = configurations.find(({ id }) => id === "torre-a");
    const cpu = offers.find(({ id }) => id === "oferta-cpu-b");
    if (!tower || !cpu)
      throw new Error("Torres A e B ausentes na demonstração.");
    tower.status = "archived";
    cpu.pixCents = 37_000;
  } else if (
    scenario === "all-configurations-withdrawn" ||
    scenario === "comparar-compras"
  ) {
    for (const tower of configurations) tower.status = "archived";
  }
}

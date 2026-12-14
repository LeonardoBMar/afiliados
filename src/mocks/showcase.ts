import { z } from "zod";
import { createCatalog, expiredAtBoundary } from "./catalog";

export const showcaseScenarioSchema = z.enum([
  "full-showcase",
  "two-builds",
  "single-build",
  "over-budget",
  "unavailable",
  "expired",
  "empty",
  "missing-image",
  "slow-response",
  "failure",
]);
export type ShowcaseScenario = z.infer<typeof showcaseScenarioSchema>;

export function createShowcaseCatalog(scenario: ShowcaseScenario) {
  if (scenario === "failure")
    throw new Error("Falha simulada na leitura do catálogo");
  if (scenario === "empty")
    return { stores: [], models: [], offers: [], configurations: [] };
  if (scenario === "two-builds") return createCatalog("two");
  if (scenario === "single-build" || scenario === "over-budget") {
    const catalog = createCatalog("single");
    // Esta demonstração tem avaliação editorial, mas não tem medição de FPS.
    for (const tower of catalog.configurations)
      for (const profile of tower.profiles) delete profile.benchmark;
    return catalog;
  }

  const catalog = createCatalog();
  for (const offer of catalog.offers) {
    if (offer.modelId !== "memory") continue;
    if (scenario === "expired") offer.checkedAt = expiredAtBoundary;
    if (scenario === "unavailable") offer.inStock = false;
  }
  return catalog;
}

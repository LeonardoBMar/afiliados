import type { ShowcaseScenario } from "../features/showcase/preview-scenarios";
import { createCatalog, expiredAtBoundary } from "./catalog";

function catalogWithout(missing: "benchmark" | "methodology") {
  const catalog = createCatalog(missing === "benchmark" ? "single" : "full");
  // Até duas torres, sem reordenar o catálogo nem descartar ofertas.
  catalog.configurations = catalog.configurations.slice(0, 2);
  for (const tower of catalog.configurations)
    for (const profile of tower.profiles) {
      if (missing === "benchmark") delete profile.benchmark;
      else delete profile.benchmark?.methodology;
    }
  return catalog;
}

export function createShowcaseCatalog(scenario: ShowcaseScenario) {
  if (scenario === "empty" || scenario === "failure")
    return createCatalog(scenario);
  if (scenario === "two-builds") return createCatalog("two");
  if (scenario === "single-build" || scenario === "over-budget")
    return catalogWithout("benchmark");
  if (scenario === "unknown-methodology") return catalogWithout("methodology");

  const catalog = createCatalog();
  const memory = catalog.offers.filter((offer) => offer.modelId === "memory");
  for (const offer of memory) {
    if (scenario === "expired") offer.checkedAt = expiredAtBoundary;
    if (scenario === "unavailable") offer.inStock = false;
  }
  return catalog;
}

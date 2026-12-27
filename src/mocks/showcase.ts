import { createCatalog, expiredAtBoundary, isGamingProfile } from "./catalog";
import type { ShowcaseScenario } from "@/features/showcase/preview-scenarios";

const longTitleCode = "RX8900XTREMEOCEDITIONDUALFAN40960";

function catalogWithout(missing: "benchmark" | "methodology") {
  const catalog = createCatalog(missing === "benchmark" ? "single" : "full");
  // Até duas torres, sem reordenar o catálogo nem descartar ofertas.
  catalog.configurations = catalog.configurations.slice(0, 2);
  for (const tower of catalog.configurations)
    for (const profile of tower.profiles) {
      if (!isGamingProfile(profile)) continue;
      if (missing === "benchmark") delete profile.benchmark;
      else delete profile.benchmark?.methodology;
    }
  return catalog;
}

function applyShowcaseScenario(
  catalog: ReturnType<typeof createCatalog>,
  scenario: ShowcaseScenario,
) {
  if (scenario === "long-title") {
    for (const tower of catalog.configurations) tower.name = longTitleCode;
    return catalog;
  }
  const memory = catalog.offers.filter((offer) => offer.modelId === "memory");
  for (const offer of memory) {
    if (scenario === "expired") offer.checkedAt = expiredAtBoundary;
    if (scenario === "unavailable") offer.inStock = false;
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
  return applyShowcaseScenario(createCatalog(), scenario);
}

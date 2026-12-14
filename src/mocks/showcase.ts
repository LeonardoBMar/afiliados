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
  "failure",
]);
export type ShowcaseScenario = z.infer<typeof showcaseScenarioSchema>;

export function createShowcaseCatalog(scenario: ShowcaseScenario) {
  if (scenario === "failure")
    throw new Error("Falha simulada na leitura do catálogo");
  const catalog = createCatalog();
  if (scenario === "empty")
    return { stores: [], models: [], offers: [], configurations: [] };
  for (const offer of catalog.offers) {
    if (offer.modelId !== "memory") continue;
    if (scenario === "expired") offer.checkedAt = expiredAtBoundary;
    if (scenario === "unavailable") offer.inStock = false;
  }
  if (scenario === "full-showcase" || scenario === "two-builds") {
    const [base] = catalog.configurations;
    const cpu = catalog.offers.find((offer) => offer.id === "oferta-cpu");
    if (!base || !cpu) throw new Error("Simulação sem torre ou processador");
    catalog.configurations = [];
    const builds =
      scenario === "two-builds"
        ? ([
            ["a", 102000, 1, 100],
            ["b", 122000, 2, 140],
          ] as const)
        : ([
            ["a", 102000, 2, 100],
            ["b", 122000, 1, 140],
            ["c", 152000, 3, 180],
          ] as const);
    for (const [suffix, price, rank, fps] of builds) {
      const modelId = suffix === "a" ? "cpu" : "cpu-" + suffix;
      if (suffix !== "a") {
        catalog.models.push({
          id: modelId,
          name: "Processador " + suffix.toUpperCase(),
          role: "cpu",
          included: ["graphics", "cooling"],
        });
        catalog.offers.push({
          ...cpu,
          id: "oferta-" + modelId,
          modelId,
          pixCents: price,
          url: "https://loja-a.example/" + modelId,
        });
      }
      catalog.configurations.push({
        ...base,
        id: "torre-" + suffix,
        name: "Torre " + suffix.toUpperCase() + " (simulação)",
        items: base.items.map((item) =>
          item.modelId === "cpu" ? { ...item, modelId } : { ...item },
        ),
        profiles: base.profiles.map((profile) => ({
          ...profile,
          rank,
          rationale:
            profile.rationale +
            " Vídeo integrado avaliado com este processador.",
          benchmark: {
            fps,
            preset: profile.priority === "fluidez" ? "baixo" : "alto",
            source:
              "https://medicao.example/" +
              profile.game +
              "/" +
              profile.priority,
          },
        })),
      });
    }
  }
  return catalog;
}

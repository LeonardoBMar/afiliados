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
  const catalog = createCatalog();
  if (scenario === "empty")
    return { stores: [], models: [], offers: [], configurations: [] };
  for (const offer of catalog.offers) {
    if (offer.modelId !== "memory") continue;
    if (scenario === "expired") offer.checkedAt = expiredAtBoundary;
    if (scenario === "unavailable") offer.inStock = false;
  }
  if (
    scenario === "full-showcase" ||
    scenario === "two-builds" ||
    scenario === "missing-image" ||
    scenario === "slow-response"
  ) {
    const [base] = catalog.configurations;
    const cpu = catalog.offers.find((offer) => offer.id === "oferta-cpu");
    if (!base || !cpu) throw new Error("Simulação sem torre ou processador");
    catalog.configurations = [];
    const builds =
      scenario === "two-builds"
        ? ([
            ["a", 102000, 0, 1, 100],
            ["b", 50000, 72000, 2, 140],
          ] as const)
        : ([
            ["a", 102000, 0, 2, 100],
            ["b", 50000, 72000, 1, 140],
            ["c", 58000, 94000, 3, 180],
          ] as const);
    for (const [suffix, price, graphicsPrice, rank, fps] of builds) {
      const modelId = suffix === "a" ? "cpu" : "cpu-" + suffix;
      const graphicsId = "video-" + suffix;
      if (suffix !== "a") {
        catalog.models.push(
          {
            id: modelId,
            name: `Processador ${suffix.toUpperCase()} · ${suffix === "b" ? 6 : 8} núcleos`,
            role: "cpu",
            included: ["cooling"],
          },
          {
            id: graphicsId,
            name: `Placa de vídeo ${suffix.toUpperCase()} · ${suffix === "b" ? 6 : 8} GB`,
            role: "graphics",
            included: [],
          },
        );
        catalog.offers.push(
          {
            ...cpu,
            id: "oferta-" + modelId,
            modelId,
            pixCents: price,
            url: "https://loja-a.example/" + modelId,
          },
          {
            ...cpu,
            id: "oferta-" + graphicsId,
            modelId: graphicsId,
            pixCents: graphicsPrice,
            url: "https://loja-a.example/" + graphicsId,
          },
        );
      }
      catalog.configurations.push({
        ...base,
        id: "torre-" + suffix,
        name: "Torre " + suffix.toUpperCase() + " (simulação)",
        items: [
          ...base.items.map((item) =>
            item.modelId === "cpu" ? { ...item, modelId } : { ...item },
          ),
          ...(suffix === "a" ? [] : [{ modelId: graphicsId, quantity: 1 }]),
        ],
        profiles: base.profiles.map((profile) => ({
          ...profile,
          rank,
          rationale:
            suffix === "a"
              ? "A combinação com vídeo integrado reduz o total das peças para jogar em 1080p."
              : "O vídeo dedicado permite atingir mais quadros por segundo em 1080p nesta simulação.",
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
  const summary = new Map([
    ["cpu", "Processador A · 4 núcleos"],
    ["memory", "Módulo DDR4 · 8 GB"],
    ["storage", "SSD NVMe · 1 TB"],
  ]);
  for (const model of catalog.models)
    model.name = summary.get(model.id) ?? model.name;
  return catalog;
}

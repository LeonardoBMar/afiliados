import {
  catalogSchema,
  gameSchema,
  prioritySchema,
} from "../features/catalog/schemas";

export const referenceTime = "2026-12-13T15:00:00Z";
export const expiredAtBoundary = new Date(
  Date.parse(referenceTime) - 24 * 60 * 60 * 1000,
).toISOString();

export function createCatalog() {
  const parts = [
    ["cpu", "Processador A", 1, 102000],
    ["motherboard", "Placa-mãe B", 1, 82000],
    ["memory", "Memória C", 2, 56000],
    ["storage", "SSD D", 1, 65000],
    ["powerSupply", "Fonte E", 1, 76000],
    ["case", "Gabinete F", 1, 61000],
  ] as const;
  const offers = parts.map(([modelId, , quantity, pixCents]) => ({
    id: "oferta-" + modelId,
    modelId,
    quantity,
    pixCents,
    storeId: "loja-a",
    url: "https://loja-a.example/" + modelId,
    affiliate: false,
    active: true,
    inStock: true,
    conditional: false,
    checkedAt: "2026-12-13T14:00:00Z",
  }));
  const cpu = offers.find((o) => o.modelId === "cpu");
  if (!cpu) throw new Error("Processador ausente na simulação");
  return catalogSchema.parse({
    stores: [
      { id: "loja-a", name: "Loja A (simulação)" },
      { id: "loja-b", name: "Loja B (simulação)" },
    ],
    models: parts.map(([role, name]) => ({
      id: role,
      role,
      name,
      included: role === "cpu" ? ["graphics", "cooling"] : [],
    })),
    configurations: [
      {
        id: "torre-a",
        revision: 1,
        status: "published",
        name: "Torre A (simulação)",
        items: parts.map(([modelId, , quantity]) => ({ modelId, quantity })),
        profiles: gameSchema.options.flatMap((game) =>
          prioritySchema.options.map((priority) => ({
            game,
            priority,
            resolution: "1080p",
            rank: 1,
            rationale: `Exemplo fictício de adequação a ${game} para ${priority} em 1080p.`,
            source: `https://referencia.example/${game}/${priority}`,
          })),
        ),
      },
    ],
    offers: [
      ...offers,
      {
        ...cpu,
        id: "alternativa",
        storeId: "loja-b",
        affiliate: true,
        url: "https://loja-b.example/cpu",
        pixCents: 113000,
      },
    ],
  });
}

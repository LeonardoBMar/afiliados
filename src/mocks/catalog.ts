import {
  catalogSchema,
  gameSchema,
  prioritySchema,
  type Configuration,
  type Offer,
} from "../features/catalog/schemas";

export const referenceTime = "2026-12-13T15:00:00Z";
export const catalogClock = () => new Date(referenceTime);
export const expiredAtBoundary = new Date(
  Date.parse(referenceTime) - 24 * 60 * 60 * 1000,
).toISOString();

const parts = [
  ["cpu", "Processador A · 4 núcleos", 1, 102000],
  ["motherboard", "Placa-mãe B", 1, 82000],
  ["memory", "Módulo DDR4 · 8 GB", 2, 56000],
  ["storage", "SSD NVMe · 1 TB", 1, 65000],
  ["powerSupply", "Fonte E", 1, 76000],
  ["case", "Gabinete F", 1, 61000],
] as const;

const dedicated = [
  ["b", 6, 50000, 72000, 140, 1],
  ["c", 8, 58000, 94000, 180, 3],
] as const;

function offer(modelId: string, quantity: number, pixCents: number): Offer {
  return {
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
  };
}

function profiles(
  rank: number,
  fps: number,
  rationale: string,
): Configuration["profiles"] {
  return gameSchema.options.flatMap((game) =>
    prioritySchema.options.map((priority) => ({
      game,
      priority,
      resolution: "1080p",
      rank,
      rationale: game + " · " + rationale,
      source: `https://referencia.example/${game}/${priority}`,
      benchmark: {
        metric: "average-fps",
        fps,
        preset: priority === "fluidez" ? "baixo" : "alto",
        source: `https://medicao.example/${game}/${priority}`,
      },
    })),
  );
}

export function createCatalog(variant: "full" | "single" | "two" = "full") {
  const offers = parts.map(([modelId, , quantity, pixCents]) =>
    offer(modelId, quantity, pixCents),
  );
  offers.push({
    ...offer("cpu", 1, 113000),
    id: "alternativa",
    storeId: "loja-b",
    affiliate: true,
    url: "https://loja-b.example/cpu",
  });
  const models = parts.map(([role, name]) => ({
    id: role,
    role,
    name,
    included: role === "cpu" ? ["graphics", "cooling"] : [],
  }));
  const base: Configuration = {
    id: "torre-a",
    revision: 1,
    status: "published",
    name: "Torre A (simulação)",
    items: parts.map(([modelId, , quantity]) => ({ modelId, quantity })),
    profiles: profiles(
      variant === "full" ? 2 : 1,
      100,
      "A combinação com vídeo integrado reduz o total das peças para jogar em 1080p.",
    ),
  };
  const configurations = [base];
  const alternatives =
    variant === "full"
      ? dedicated
      : variant === "two"
        ? dedicated.slice(0, 1)
        : [];
  const additionalModels = [];
  for (const [id, spec, cpuPrice, videoPrice, fps, rank] of alternatives) {
    const cpu = "cpu-" + id;
    const graphics = "video-" + id;
    const name = id.toUpperCase();
    additionalModels.push(
      {
        id: cpu,
        name: `Processador ${name} · ${spec} núcleos`,
        role: "cpu",
        included: ["cooling"],
      },
      {
        id: graphics,
        name: `Placa de vídeo ${name} · ${spec} GB`,
        role: "graphics",
        included: [],
      },
    );
    offers.push(offer(cpu, 1, cpuPrice), offer(graphics, 1, videoPrice));
    configurations.push({
      ...base,
      id: "torre-" + id,
      name: `Torre ${name} (simulação)`,
      items: [
        ...base.items.map((item) =>
          item.modelId === "cpu" ? { ...item, modelId: cpu } : item,
        ),
        { modelId: graphics, quantity: 1 },
      ],
      profiles: profiles(
        variant === "two" ? 2 : rank,
        fps,
        "O vídeo dedicado permite atingir mais quadros por segundo em 1080p nesta simulação.",
      ),
    });
  }

  return catalogSchema.parse({
    stores: [
      { id: "loja-a", name: "Loja A (simulação)" },
      { id: "loja-b", name: "Loja B (simulação)" },
    ],
    models: [...models, ...additionalModels],
    configurations,
    offers,
  });
}

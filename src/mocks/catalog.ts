import {
  catalogSchema,
  gameSchema,
  prioritySchema,
} from "@/features/catalog/schemas";
import { storeIdSchema } from "@/features/catalog/sellers";
import { referenceTime } from "./catalog-clock";
import {
  baseSpecs,
  dataSheet,
  graphicsSpecsFor,
  memorySpecsFor,
  processorSpecsFor,
  specifications,
} from "./catalog-specifications";
import { directStore, marketplace, offer, partnerId } from "./stores";
import { towerCooler, towerCoolerOffer } from "./tower-cooler";
import type { Catalog, Configuration, Offer } from "@/features/catalog/schemas";
export { catalogClock, referenceTime } from "./catalog-clock";

export const expiredAtBoundary = new Date(
  Date.parse(referenceTime) - 24 * 60 * 60 * 1000,
).toISOString();

const parts = [
  ["cpu", "Processador A · 4 núcleos", 1, 102_000],
  ["motherboard", "Placa-mãe B", 1, 82_000],
  ["memory", "Módulo DDR4 · 8 GB", 2, 56_000],
  ["storage", "SSD NVMe · 1 TB", 1, 65_000],
  ["powerSupply", "Fonte E", 1, 76_000],
  ["case", "Gabinete F", 1, 61_000],
] as const;

const dedicated = {
  b: {
    cpuCores: 6,
    videoMemoryGb: 6,
    cpuPrice: 50_000,
    videoPrice: 72_000,
    fps: 140,
  },
  c: {
    cpuCores: 8,
    videoMemoryGb: 8,
    cpuPrice: 58_000,
    videoPrice: 94_000,
    fps: 180,
  },
};

const variants = {
  full: { a: 2, b: 1, c: 3 },
  single: { a: 1, b: undefined, c: undefined },
  two: { a: 1, b: 2, c: undefined },
} as const;

const gameProfiles = {
  cs2: {
    fluidez:
      "No CS2 em 1080p, a prioridade é manter movimentos suaves nas disputas de mira.",
    qualidade:
      "No CS2 em 1080p, a prioridade é preservar detalhes de modelos e superfícies dos mapas.",
  },
  valorant: {
    fluidez:
      "No Valorant em 1080p, a prioridade é manter movimentos suaves nas trocas rápidas de alvo.",
    qualidade:
      "No Valorant em 1080p, a prioridade é preservar os efeitos das habilidades e detalhes do cenário.",
  },
} as const;
const rationales = {
  a: {
    fluidez:
      "O vídeo integrado mantém o custo da torre mais baixo. Usar o ajuste baixo favorece movimentos suaves nas partidas.",
    qualidade:
      "O vídeo integrado é a opção de entrada para detalhes em 1080p, com margem menor para ativar efeitos e manter a fluidez.",
  },
  b: {
    fluidez:
      "A placa de vídeo dedicada de 6 GB oferece margem para jogar no ajuste baixo, com uma composição que prioriza fluidez e custo.",
    qualidade:
      "A placa de vídeo dedicada de 6 GB permite priorizar detalhes e efeitos no ajuste alto dentro da proposta de custo da torre.",
  },
  c: {
    fluidez:
      "O processador de oito núcleos e o vídeo dedicado de 8 GB compõem a opção voltada para partidas rápidas no ajuste baixo.",
    qualidade:
      "A placa de vídeo dedicada de 8 GB dá margem para priorizar texturas, sombras e efeitos no ajuste alto.",
  },
} as const;

export function isGamingProfile(profile: Configuration["profiles"][number]) {
  return profile.purpose !== "study-work";
}

function profiles(
  rank: number,
  fps: number,
  tower: keyof typeof rationales,
): Configuration["profiles"] {
  const entries: Configuration["profiles"] = gameSchema.options.flatMap(
    (game) =>
      prioritySchema.options.map((priority) => ({
        game,
        priority,
        resolution: "1080p",
        rank,
        rationale: `${gameProfiles[game][priority]} ${rationales[tower][priority]}`,
        source: `https://referencia.example/torre-${tower}/${game}/${priority}`,
        preset: priority === "fluidez" ? "baixo" : "alto",
        gameVersion: "Demonstração 2026.12",
        simulated: true,
        date: "2026-12-13",
        methodology:
          "Avaliação editorial simulada da composição e do ajuste gráfico para o perfil.",
        benchmark: {
          scope: "complete-system",
          reviewStatus: "validated",
          sourceKind: "first-party",
          protocolId: "demo-replay-2026.12",
          configurationId: `torre-${tower}`,
          revision: 1,
          game,
          priority,
          resolution: "1080p",
          gameVersion: "Demonstração 2026.12",
          simulated: true,
          date: "2026-12-12",
          methodology:
            "Média simulada dos quadros por segundo em três execuções de 60 segundos do mesmo replay para o jogo e perfil (protocolo 2026.12).",
          upscaling: game === "cs2" ? "disabled" : "not-applicable",
          frameGeneration: "not-applicable",
          metric: "average-fps",
          fps,
          preset: priority === "fluidez" ? "baixo" : "alto",
          source: `https://medicao.example/torre-${tower}/${game}/${priority}`,
        },
      })),
  );
  if (tower === "a" || tower === "b") entries.push(studyProfile(tower));
  return entries;
}

function studyProfile(tower: "a" | "b"): Configuration["profiles"][number] {
  const workload = tower === "a" ? "cotidiano" : "multitarefa";
  return {
    purpose: "study-work",
    workload,
    rank: 1,
    simulated: true,
    date: "2026-12-13",
    source: `https://referencia.example/torre-${tower}/${workload}`,
    methodology:
      "Avaliação editorial simulada das atividades na composição completa, sem testes de aplicações profissionais.",
    rationale:
      workload === "cotidiano"
        ? "Os 16 GB de RAM e o SSD de 1 TB atendem a aulas, navegação e documentos com vídeo integrado. Não avaliamos reuniões com vários aplicativos simultâneos."
        : "Os seis núcleos e os 16 GB de RAM atendem a reuniões com planilhas e várias abas abertas. O SSD de 1 TB acomoda arquivos locais. Não avaliamos edição de vídeo.",
  };
}

// Somente a base determinística é reutilizada. Cada cenário altera sua própria cópia.
function fixture<T extends Catalog>(build: () => T) {
  let template: T | undefined;
  return () => structuredClone((template ??= build()));
}

const templates = {
  full: fixture(() => buildCatalog("full")),
  two: fixture(() => buildCatalog("two")),
  single: fixture(() => buildCatalog("single")),
};

export function createCatalog(
  variant: keyof typeof variants | "empty" | "failure" = "full",
): Catalog {
  if (variant === "failure")
    throw new Error("Falha simulada na leitura do catálogo");
  if (variant === "empty")
    return { stores: [], models: [], offers: [], configurations: [] };

  return templates[variant]();
}

function buildCatalog(variant: keyof typeof variants): Catalog {
  const ranks = variants[variant];
  const offers = parts.map(([modelId, , quantity, pixCents]) =>
    offer(modelId, quantity, pixCents),
  );
  offers.push({
    ...offer("cpu", 1, 113_000),
    id: "alternativa",
    storeId: storeIdSchema.parse("loja-b"),
    affiliate: true,
    url: "https://loja-b.example/cpu",
  });
  const technical = baseSpecs();
  const models = parts.map(([role, name]) => ({
    id: role,
    familyId: `series-${role}`,
    status: "published",
    ...(role === "storage"
      ? {
          subcategory: "ssd",
          capacityGb: 1000,
          capacitySource: dataSheet(role),
        }
      : {}),
    technical: technical[role],
    role,
    name,
    specifications: specifications[role],
    included: role === "cpu" ? ["graphics", "cooling"] : [],
  }));
  const base: Configuration = {
    id: "torre-a",
    conditions: { cpu: { included: ["graphics", "cooling"] } },
    revision: 1,
    status: "published",
    name: "Torre A (simulação)",
    items: parts.map(([modelId, , quantity]) => ({ modelId, quantity })),
    profiles: profiles(ranks.a, 100, "a"),
  };
  const additions = addGamingTowers(ranks, base);
  offers.push(...additions.offers);

  return catalogSchema.parse({
    stores: [
      directStore("loja-a", "Loja A (simulação)"),
      directStore("loja-b", "Loja B (simulação)"),
    ],
    models: [...models, ...additions.models],
    configurations: [base, ...additions.configurations],
    offers,
  });
}

function addGamingTowers(
  ranks: (typeof variants)[keyof typeof variants],
  base: Configuration,
) {
  const configurations: Configuration[] = [];
  const models = [];
  const offers: Offer[] = [];
  for (const id of ["b", "c"] as const) {
    const rank = ranks[id];
    if (rank === undefined) continue;
    const { cpuCores, videoMemoryGb, cpuPrice, videoPrice, fps } =
      dedicated[id];
    const cpu = `cpu-${id}`;
    const graphics = `video-${id}`;
    const name = id.toUpperCase();
    models.push(
      {
        id: cpu,
        familyId: "series-cpu",
        technical: processorSpecsFor(cpu, "present"),
        status: "published",
        name: `Processador ${name} · ${cpuCores} núcleos`,
        role: "cpu",
        specifications: {
          summary: `${cpuCores * 2} threads`,
          detail: `${cpuCores} núcleos com cooler de fábrica.`,
        },
        included: ["cooling"],
      },
      {
        id: graphics,
        familyId: "series-graphics",
        technical: graphicsSpecsFor(graphics, videoMemoryGb),
        status: "published",
        name: `Placa de vídeo ${name} · ${videoMemoryGb} GB`,
        role: "graphics",
        specifications: {
          summary: "Memória GDDR6",
          detail: `${videoMemoryGb} GB de memória de vídeo dedicada.`,
        },
        included: [],
      },
    );
    offers.push(offer(cpu, 1, cpuPrice), offer(graphics, 1, videoPrice));
    configurations.push({
      ...base,
      id: `torre-${id}`,
      conditions: { [cpu]: { included: ["cooling"] } },
      name: `Torre ${name} (simulação)`,
      items: [
        ...base.items.map((item) =>
          item.modelId === "cpu" ? { ...item, modelId: cpu } : item,
        ),
        { modelId: graphics, quantity: 1 },
      ],
      profiles: profiles(rank, fps, id),
    });
  }
  return { configurations, models, offers };
}

export const createDetailedCompositionCatalog = fixture(() => {
  const catalog = createCatalog("two");
  return catalogSchema.parse({
    ...catalog,
    configurations: catalog.configurations
      .filter(({ id }) => id === "torre-b")
      .map((tower) => ({
        ...tower,
        conditions: { "memory-kit": { unitsPerKit: 2, included: [] } },
        items: [
          ...tower.items,
          { modelId: "memory-kit", quantity: 1 },
          { modelId: "cooling", quantity: 1 },
        ],
        // O kit e o cooler alteram a composição avaliada para multitarefa.
        profiles: tower.profiles.filter(isGamingProfile).map((profile) => ({
          ...profile,
          benchmark: undefined,
        })),
      })),
    models: detailedModels(catalog),
    offers: detailedOffers(catalog),
  });
});

function detailedModels(catalog: Catalog): Catalog["models"] {
  return [
    ...catalog.models.map((model) =>
      model.role === "cpu" && model.id === "cpu-b"
        ? {
            ...model,
            technical: processorSpecsFor("cpu-b sem cooler", "absent"),
            name: "Processador Série Edição Especial de Alto Desempenho · Revisão de Catálogo 2026 para Bancadas Compactas",
            specifications: {
              summary: "12 threads",
              detail: "6 núcleos com refrigeração comprada à parte.",
            },
            included: [],
          }
        : model,
    ),
    {
      id: "memory-kit",
      familyId: "series-memory",
      status: "published",
      name: "Kit DDR4 · 16 GB",
      role: "memory",
      unitsPerKit: 2,
      kitSource: dataSheet("memory-kit"),
      technical: memorySpecsFor("memory-kit"),
      included: [],
      specifications: {
        summary: "3.200 MT/s",
        detail: "DDR4 de 8 GB por módulo.",
      },
    },
    towerCooler(),
  ];
}

function detailedOffers(catalog: Catalog): Offer[] {
  return [
    ...catalog.offers.map((entry) => {
      if (entry.modelId === "cpu-b")
        return { ...entry, pixCents: 1_234_567_890_012 };
      return entry.modelId === "video-b"
        ? { ...entry, pixCents: 123_456 }
        : entry;
    }),
    offer("memory-kit", 1, 12_345),
    towerCoolerOffer(),
  ];
}

export const createOfferComparisonCatalog = fixture(() => {
  const catalog = createCatalog();
  const recent = "2026-12-13T14:30:00Z";
  return catalogSchema.parse({
    ...catalog,
    stores: [
      ...catalog.stores,
      directStore("loja-c", "Loja C (simulação)"),
      marketplace("loja-d", "Loja D (simulação)", "Parceiro D"),
    ],
    offers: [
      ...catalog.offers,
      {
        ...offer("memory", 1, 28_000),
        id: "memoria-avulsa",
      },
      {
        ...offer("memory", 2, 56_000),
        id: "memoria-c",
        storeId: "loja-c",
        url: "https://loja-c.example/memory",
        checkedAt: recent,
      },
      {
        ...offer("memory", 2, 56_000),
        id: "memoria-b",
        storeId: "loja-b",
        url: "https://loja-b.example/memory",
        checkedAt: recent,
        affiliate: true,
      },
      {
        ...offer("memory", 2, 58_000),
        id: "memoria-d",
        storeId: "loja-d",
        sellerId: partnerId,
        fulfilledBy: "platform",
        url: "https://loja-d.example/memory",
      },
      {
        ...offer("storage", 1, 66_000),
        id: "ssd-b",
        storeId: "loja-b",
        url: "https://loja-b.example/storage",
      },
    ],
  });
});

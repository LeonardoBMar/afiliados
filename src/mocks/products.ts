import { desktopOfferConditionSchema } from "@/features/catalog/desktop-offer-conditions";
import { productCatalogSchema } from "@/features/catalog/products";
import { storeIdSchema } from "@/features/catalog/sellers";
import { createCatalog } from "./catalog";
import { dataSheet } from "./catalog-specifications";
import {
  atlasWarranty,
  createAtlasCondition,
  createAtlasRevision,
  manualSource,
} from "./desktop-revision";
import { featuredProducts, radarListings } from "./radar";
import { offer } from "./stores";
import { towerCooler, towerCoolerOffer } from "./tower-cooler";

function featuredModel(product: (typeof featuredProducts)[number]) {
  const { id, name, familyId, brand, status, category } = product;
  const identity = { id, name, familyId, brand, status };
  if (product.kind === "peripheral")
    return {
      ...identity,
      kind: product.kind,
      category,
      terms: "terms" in product ? product.terms : [],
    };
  const source = dataSheet(id);
  if (product.category === "storage")
    return {
      ...identity,
      role: category,
      subcategory: product.subcategory,
      capacityGb: 1000,
      capacitySource: source,
    };
  if (product.category === "memory")
    return {
      ...identity,
      role: category,
      technical: {
        generation: { value: "DDR5", source },
        moduleCapacity: { value: 16, unit: "GB", source },
      },
    };
  return { ...identity, role: category };
}

const additionalModels = [
  {
    id: "board-am5",
    familyId: "board-am5",
    name: "Placa-mãe AM5",
    role: "motherboard",
    status: "published",
    technical: {
      socket: { value: "AM5", source: dataSheet("board-am5") },
      memorySlots: { value: 4, unit: "slots", source: dataSheet("board-am5") },
    },
  },
  {
    id: "fan-120",
    familyId: "flux-fan",
    brand: "Flux",
    name: "Ventoinha Flux 120 mm",
    role: "cooling",
    subcategory: "fan",
    technical: {
      fanDiameter: { value: 120, unit: "mm", source: dataSheet("fan-120") },
    },
    status: "published",
  },
  {
    id: "arc-24",
    familyId: "arc-display",
    brand: "Arc",
    name: "Monitor Arc 24",
    kind: "peripheral",
    category: "monitor",
    status: "published",
  },
  {
    id: "arc-base",
    familyId: "arc",
    brand: "Arc",
    name: "Arc Base • Apoio de monitor",
    status: "published",
    kind: "accessory",
    category: "suporte",
  },
  {
    id: "flux-d32",
    familyId: "flux-d",
    brand: "Flux",
    name: "Flux D32 DDR5 32 GB",
    status: "published",
    role: "memory",
    unitsPerKit: 2,
    kitSource: dataSheet("flux-d32"),
    technical: {
      generation: { value: "DDR5", source: dataSheet("flux-d32") },
      moduleCapacity: { value: 16, unit: "GB", source: dataSheet("flux-d32") },
    },
    specifications: { summary: "Kit com 2 módulos de 16 GB" },
  },
  {
    id: "atlas-g",
    familyId: "atlas",
    brand: "Atlas",
    name: "Atlas G",
    status: "published",
    kind: "desktop",
    category: "computador",
    profiles: (["cs2", "valorant"] as const).map((game) => ({
      game,
      priority: "fluidez",
      resolution: "1080p",
      rank: 1,
      source: `https://referencia.example/atlas-g/${game}`,
      simulated: true,
      rationale: "Avaliação simulada do Atlas G em 1080p com foco em fluidez.",
    })),
  },
  {
    id: "arc-desk",
    familyId: "arc",
    brand: "Arc",
    name: "Arc Desk • Suporte de mesa",
    status: "published",
    kind: "accessory",
    category: "suporte",
  },
  {
    id: "gpu-4060",
    familyId: "rtx-4060",
    brand: "ASUS",
    technical: {
      chipManufacturer: { value: "NVIDIA", source: dataSheet("gpu-4060") },
      videoMemory: { value: 8, unit: "GB", source: dataSheet("gpu-4060") },
    },
    name: "GeForce RTX 4060",
    role: "graphics",
    status: "published",
  },
  {
    id: "gpu-4060-ti",
    familyId: "rtx-4060",
    brand: "NVIDIA",
    name: "GeForce RTX 4060 Ti",
    role: "graphics",
    status: "published",
  },
  {
    id: "cpu-5600",
    familyId: "ryzen-5000",
    brand: "AMD",
    name: "Ryzen 5 5600",
    role: "cpu",
    status: "published",
  },
];

function storeB(modelId: string, pixCents: number) {
  return {
    ...offer(modelId, 1, pixCents),
    id: `${modelId}-b`,
    storeId: storeIdSchema.parse("loja-b"),
    url: `https://loja-b.example/${modelId}`,
  };
}
export function createProductCatalog() {
  const base = createCatalog();
  const radar = radarListings();
  return productCatalogSchema.parse({
    ...base,
    stores: [...base.stores, ...radar.stores],
    models: [
      ...base.models,
      towerCooler(),
      ...featuredProducts.map(featuredModel),
      ...additionalModels,
    ],
    offers: [
      ...base.offers,
      towerCoolerOffer(),
      offer("fan-120", 1, 4900),
      offer("arc-24", 1, 79_900),
      ...radar.offers,
      offer("gpu-4060", 1, 184_900),
      storeB("gpu-4060", 189_900),
      storeB("gpu-4060-ti", 187_500),
      offer("cpu-5600", 1, 64_900),
      offer("atlas-g", 1, 475_000),
    ],
  });
}

export function createSearchCatalog() {
  const revision = createAtlasRevision();
  const listing = {
    revision: {
      ...revision,
      connectivity: {
        desktopId: revision.desktopId,
        revision: revision.revision,
        scope: "exact-revision" as const,
        wifi: {
          state: "present" as const,
          standard: "Wi-Fi 6",
          source: { ...manualSource },
        },
      },
    },
    baseline: createAtlasRevision(),
    conditions: [
      desktopOfferConditionSchema.parse({
        ...createAtlasCondition(),
        warranty: atlasWarranty(12),
      }),
    ],
  };
  return { ...createProductCatalog(), desktops: [listing] };
}

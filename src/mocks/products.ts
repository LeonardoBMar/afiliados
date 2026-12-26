import { productCatalogSchema } from "@/features/catalog/products";
import { storeIdSchema } from "@/features/catalog/sellers";
import { createCatalog } from "./catalog";
import { dataSheet } from "./catalog-specifications";
import { featuredProducts, radarListings } from "./radar";
import { directId, offer, partnerId } from "./stores";
import { towerCooler, towerCoolerOffer } from "./tower-cooler";
import type { ProductCatalog } from "@/features/catalog/products";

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

type PeripheralModel = Extract<
  ProductCatalog["models"][number],
  { kind: string }
>;

function peripheralOffer(
  modelId: string,
  storeId: "orbital" | "pulso",
  pixCents: number,
  partner = false,
) {
  return {
    ...offer(modelId, 1, pixCents),
    id: `${modelId}-${storeId}${partner ? "-partner" : ""}`,
    storeId: storeIdSchema.parse(storeId),
    sellerId: partner ? partnerId : directId,
    fulfilledBy: partner ? ("platform" as const) : ("seller" as const),
    affiliate: partner,
    url: `https://${storeId}.example.invalid/${modelId}`,
  };
}

const peripheralTechnicalById: Record<
  string,
  NonNullable<PeripheralModel["technical"]>
> = {
  "vector-m2": {
    weight: { value: 58, unit: "g", source: dataSheet("vector-m2") },
    connection: { value: "Sem fio 2,4 GHz", source: dataSheet("vector-m2") },
    pollingRate: { value: 4000, unit: "Hz", source: dataSheet("vector-m2") },
  },
  "axis-k75": {
    layout: { value: "ABNT2", source: dataSheet("axis-k75") },
    switchType: { value: "Magnético", source: dataSheet("axis-k75") },
    size: { value: "75%", source: dataSheet("axis-k75") },
    connection: { value: "Com fio USB-C", source: dataSheet("axis-k75") },
    rapidTrigger: { state: "present", source: dataSheet("axis-k75") },
  },
};

const peripheralFixtureModels: PeripheralModel[] = [
  {
    id: "vector-m2-wired",
    familyId: "vector-m",
    brand: "Vector",
    name: "Vector M2 Com Fio",
    status: "published",
    kind: "peripheral",
    category: "mouse",
    technical: {
      weight: { value: 74, unit: "g", source: dataSheet("vector-m2-wired") },
      connection: {
        value: "Com fio USB",
        source: dataSheet("vector-m2-wired"),
      },
      pollingRate: {
        value: 1000,
        unit: "Hz",
        source: dataSheet("vector-m2-wired"),
      },
    },
  },
  {
    id: "mouse-sem-ficha",
    familyId: "vector-u",
    brand: "Vector",
    name: "Vector M0",
    status: "published",
    kind: "peripheral",
    category: "mouse",
    technical: {
      weight: { state: "unknown" },
      connection: { state: "unknown" },
      pollingRate: { state: "unknown" },
    },
  },
  {
    id: "echo-h7",
    familyId: "echo-h",
    brand: "Echo",
    name: "Echo H7 Wireless",
    status: "published",
    kind: "peripheral",
    category: "headset",
    technical: {
      connection: { value: "Sem fio 2,4 GHz", source: dataSheet("echo-h7") },
      weight: { value: 265, unit: "g", source: dataSheet("echo-h7") },
      microphone: { value: "Destacável", source: dataSheet("echo-h7") },
      battery: { value: 40, unit: "h", source: dataSheet("echo-h7") },
    },
  },
  {
    id: "echo-h7-wired",
    familyId: "echo-h",
    brand: "Echo",
    name: "Echo H7 Studio",
    status: "published",
    kind: "peripheral",
    category: "headset",
    technical: {
      connection: {
        value: "Com fio P2 3,5 mm",
        source: dataSheet("echo-h7-wired"),
      },
      weight: { value: 240, unit: "g", source: dataSheet("echo-h7-wired") },
      microphone: { state: "absent", source: dataSheet("echo-h7-wired") },
      battery: { state: "absent", source: dataSheet("echo-h7-wired") },
    },
  },
  {
    id: "headset-sem-ficha",
    familyId: "echo-u",
    brand: "Echo",
    name: "Echo H0",
    status: "published",
    kind: "peripheral",
    category: "headset",
    technical: {
      connection: { state: "unknown" },
      weight: { state: "unknown" },
      microphone: { state: "unknown" },
      battery: { state: "unknown" },
    },
  },
  {
    id: "horizon-27q",
    familyId: "horizon",
    brand: "Horizon",
    name: "Horizon 27Q IPS 180 Hz",
    status: "published",
    kind: "peripheral",
    category: "monitor",
    technical: {
      diagonal: {
        value: 27,
        unit: "polegadas",
        source: dataSheet("horizon-27q"),
      },
      resolution: { value: "2560x1440", source: dataSheet("horizon-27q") },
      panel: { value: "IPS", source: dataSheet("horizon-27q") },
      refreshRate: {
        value: 180,
        unit: "Hz",
        source: dataSheet("horizon-27q"),
      },
      sync: { value: "FreeSync Premium", source: dataSheet("horizon-27q") },
    },
  },
  {
    id: "horizon-24f",
    familyId: "horizon",
    brand: "Horizon",
    name: "Horizon 24F VA 240 Hz",
    status: "published",
    kind: "peripheral",
    category: "monitor",
    technical: {
      diagonal: {
        value: 24.5,
        unit: "polegadas",
        source: dataSheet("horizon-24f"),
      },
      resolution: { value: "1920x1080", source: dataSheet("horizon-24f") },
      panel: { value: "VA", source: dataSheet("horizon-24f") },
      refreshRate: {
        value: 240,
        unit: "Hz",
        source: dataSheet("horizon-24f"),
      },
      sync: { value: "G-Sync Compatible", source: dataSheet("horizon-24f") },
    },
  },
  {
    id: "monitor-sem-ficha",
    familyId: "horizon-u",
    brand: "Horizon",
    name: "Horizon 0",
    status: "published",
    kind: "peripheral",
    category: "monitor",
    technical: {
      diagonal: { state: "unknown" },
      resolution: { state: "unknown" },
      panel: { state: "unknown" },
      refreshRate: { state: "unknown" },
      sync: { state: "unknown" },
    },
  },
  {
    id: "axis-k75-tkl",
    familyId: "axis-k",
    brand: "Axis",
    name: "Axis K75 TKL Wireless",
    status: "published",
    kind: "peripheral",
    category: "keyboard",
    technical: {
      layout: { value: "ANSI", source: dataSheet("axis-k75-tkl") },
      switchType: { value: "Tátil", source: dataSheet("axis-k75-tkl") },
      size: { value: "TKL", source: dataSheet("axis-k75-tkl") },
      connection: {
        value: "Sem fio 2,4 GHz",
        source: dataSheet("axis-k75-tkl"),
      },
      rapidTrigger: { state: "absent", source: dataSheet("axis-k75-tkl") },
    },
  },
  {
    id: "keyboard-sem-ficha",
    familyId: "axis-u",
    brand: "Axis",
    name: "Axis K0",
    status: "published",
    kind: "peripheral",
    category: "keyboard",
    technical: {
      layout: { state: "unknown" },
      switchType: { state: "unknown" },
      size: { state: "unknown" },
      connection: { state: "unknown" },
      rapidTrigger: { state: "unknown" },
    },
  },
];

export function createPeripheralCatalog() {
  const base = createProductCatalog();
  const models = base.models.map((model) => {
    const technical = peripheralTechnicalById[model.id];
    return technical && "kind" in model ? { ...model, technical } : model;
  });
  return productCatalogSchema.parse({
    ...base,
    models: [...models, ...structuredClone(peripheralFixtureModels)],
    offers: [
      ...base.offers,
      peripheralOffer("vector-m2", "orbital", 27_990, true),
      peripheralOffer("vector-m2-wired", "orbital", 26_500, true),
      peripheralOffer("vector-m2-wired", "pulso", 28_990),
      peripheralOffer("mouse-sem-ficha", "pulso", 19_990),
      peripheralOffer("echo-h7", "pulso", 48_990),
      peripheralOffer("echo-h7", "orbital", 51_990, true),
      peripheralOffer("echo-h7-wired", "orbital", 34_990),
      peripheralOffer("headset-sem-ficha", "pulso", 22_990),
      peripheralOffer("horizon-27q", "orbital", 159_900, true),
      peripheralOffer("horizon-27q", "pulso", 164_900),
      peripheralOffer("horizon-24f", "pulso", 129_900),
      peripheralOffer("monitor-sem-ficha", "pulso", 89_900),
      peripheralOffer("axis-k75", "pulso", 59_990),
      peripheralOffer("axis-k75-tkl", "orbital", 62_990, true),
      peripheralOffer("axis-k75-tkl", "pulso", 54_990),
      peripheralOffer("keyboard-sem-ficha", "pulso", 29_990),
    ],
  });
}

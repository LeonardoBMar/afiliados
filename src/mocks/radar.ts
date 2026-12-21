import { storeIdSchema } from "@/features/catalog/sellers";
import { radarModelSchema } from "@/features/radar/schemas";
import { createCatalog, expiredAtBoundary } from "./catalog";
import {
  offer as catalogOffer,
  directStore,
  marketplace,
  partnerId,
} from "./stores";
import type { Catalog } from "@/features/catalog/schemas";
import type {
  RadarPhase,
  RadarScenario,
} from "@/features/radar/preview-scenarios";
import type { RadarCatalog } from "@/features/radar/schemas";

const stores = [
  marketplace("orbital", "Orbital Hardware", "Parceiro Orbital"),
  directStore("pulso", "Pulso Digital"),
];
export const featuredProducts = [
  {
    id: "quartz-g8",
    familyId: "quartz-g",
    brand: "Quartz",
    status: "published",
    name: "Quartz G8 Dual 8 GB",
    kind: "component",
    category: "graphics",
    illustration: "graphics",
  },
  {
    id: "nova-x4",
    familyId: "nova-x",
    brand: "Nova",
    status: "published",
    subcategory: "ssd",
    name: "Nova X4 NVMe 1 TB",
    kind: "component",
    category: "storage",
    illustration: "storage",
  },
  {
    id: "vector-m2",
    familyId: "vector-m",
    brand: "Vector",
    status: "published",
    terms: ["sem fio"],
    name: "Vector M2 Wireless",
    kind: "peripheral",
    category: "mouse",
    illustration: "mouse",
  },
  {
    id: "axis-k75",
    familyId: "axis-k",
    brand: "Axis",
    status: "published",
    name: "Axis K75 Mecânico",
    kind: "peripheral",
    category: "keyboard",
    illustration: "keyboard",
  },
  {
    id: "flux-d16",
    familyId: "flux-d",
    brand: "Flux",
    status: "published",
    name: "Flux D16 DDR5 16 GB",
    kind: "component",
    category: "memory",
  },
] as const;

const models = featuredProducts.map((product) =>
  radarModelSchema.parse({
    id: product.id,
    name: product.name,
    kind: product.kind,
    category: product.category,
    illustration: "illustration" in product ? product.illustration : undefined,
  }),
);

function offer(
  modelId: string,
  pixCents: number,
  checkedAt: string,
  storeId = "orbital",
) {
  return {
    ...catalogOffer(modelId, 1, pixCents),
    id: `${modelId}-${storeId}`,
    storeId: storeIdSchema.parse(storeId),
    url: `https://${storeId}.example.invalid/${modelId}`,
    checkedAt,
  };
}

function withReference(
  current: Omit<RadarCatalog["offers"][number], "reference">,
  pixCents: number,
  checkedAt: string,
) {
  const { modelId, storeId, quantity, conditional } = current;
  return {
    ...current,
    reference: {
      modelId,
      storeId,
      sellerId: current.sellerId,
      quantity,
      pixCents,
      checkedAt,
      conditional,
    },
  };
}

const graphics = {
  ...offer("quartz-g8", 169_990, "2026-12-13T11:42:00-03:00"),
  sellerId: partnerId,
  fulfilledBy: "platform" as const,
  affiliate: true,
};
const mouse = {
  ...offer("vector-m2", 24_990, "2026-12-13T11:50:00-03:00", "pulso"),
  affiliate: true,
};
const offers: RadarCatalog["offers"] = [
  withReference(graphics, 199_990, "2026-12-09T11:20:00-03:00"),
  offer("nova-x4", 39_990, "2026-12-13T11:10:00-03:00", "pulso"),
  withReference(mouse, 29_990, "2026-12-09T09:44:00-03:00"),
  offer("axis-k75", 57_990, "2026-12-13T09:15:00-03:00"),
  offer("flux-d16", 32_990, "2026-12-13T08:15:00-03:00", "pulso"),
  offer("quartz-g8", 179_990, "2026-12-13T11:57:00-03:00", "pulso"),
];

const longTitleCode = "RX8900XTREMEOCEDITIONDUALFAN40960";

const scenarioTransforms: Partial<
  Record<RadarScenario, (data: RadarCatalog, phase: RadarPhase) => RadarCatalog>
> = {
  failure(data, phase) {
    if (phase === "initial") throw new Error("Falha simulada do Radar");
    return data;
  },
  "empty-radar": () => ({ models: [], offers: [], stores: [] }),
  "partial-radar": (data) => ({
    ...data,
    offers: data.offers.filter(({ modelId }) => modelId !== "axis-k75"),
  }),
  expired: (data) => ({
    ...data,
    offers: data.offers.map((item) => ({
      ...item,
      checkedAt: expiredAtBoundary,
    })),
  }),
  "missing-image": (data) => ({
    ...data,
    models: data.models.map((model) => ({ ...model, illustration: undefined })),
  }),
  "long-title": (data) => ({
    ...data,
    models: data.models.map((model, index) =>
      index === 0 ? { ...model, name: longTitleCode } : model,
    ),
  }),
  "price-change": (data, phase) =>
    phase === "verify"
      ? {
          ...data,
          offers: data.offers.map((item) =>
            item.id === graphics.id ? { ...item, pixCents: 202_990 } : item,
          ),
        }
      : data,
};

export function radarListings() {
  return structuredClone({ offers, stores });
}

function radarProducts(catalog: Catalog) {
  const data: RadarCatalog = {
    models: structuredClone(models),
    ...radarListings(),
  };
  const gpu = catalog.models.find(({ id }) => id === "video-b");
  if (gpu?.status !== "published" || gpu.role !== "graphics") return data;
  data.models.push({
    id: gpu.id,
    name: gpu.name,
    kind: "component",
    category: gpu.role,
    illustration: gpu.role,
  });
  const shared = catalog.offers.filter(({ modelId }) => modelId === gpu.id);
  const storeIds = new Set(shared.map(({ storeId }) => storeId));
  data.offers.push(...structuredClone(shared));
  data.stores.push(
    ...structuredClone(catalog.stores.filter(({ id }) => storeIds.has(id))),
  );
  return data;
}

export function createRadarCatalog(
  scenario: RadarScenario,
  phase: RadarPhase,
  catalog: Catalog = createCatalog(),
) {
  const data = radarProducts(catalog);
  const transform = scenarioTransforms[scenario];
  return transform ? transform(data, phase) : data;
}

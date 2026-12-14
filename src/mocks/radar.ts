import type { RadarCatalog } from "../features/radar/schemas";
import type { RadarScenario } from "../features/radar/preview-scenarios";

export const radarTime = "2026-12-14T14:00:00-03:00";
const stores = [
  { id: "orbital", name: "Orbital Hardware" },
  { id: "pulso", name: "Pulso Digital" },
];
const models = [
  {
    id: "quartz-g8",
    name: "Quartz G8 Dual 8 GB",
    kind: "component",
    category: "graphics",
    illustration: "graphics",
  },
  {
    id: "nova-x4",
    name: "Nova X4 NVMe 1 TB",
    kind: "component",
    category: "storage",
    illustration: "storage",
  },
  {
    id: "vector-m2",
    name: "Vector M2 Wireless",
    kind: "peripheral",
    category: "mouse",
    illustration: "mouse",
  },
  {
    id: "axis-k75",
    name: "Axis K75 Mecânico",
    kind: "peripheral",
    category: "keyboard",
    illustration: "keyboard",
  },
  {
    id: "flux-d16",
    name: "Flux D16 DDR5 16 GB",
    kind: "component",
    category: "memory",
  },
] satisfies RadarCatalog["models"];

function offer(
  modelId: string,
  pixCents: number,
  checkedAt: string,
  storeId = "orbital",
  affiliate = false,
) {
  return {
    id: `${modelId}-${storeId}`,
    modelId,
    storeId,
    quantity: 1,
    url: `https://${storeId}.example.invalid/${modelId}`,
    pixCents,
    checkedAt,
    active: true,
    inStock: true,
    conditional: false,
    affiliate,
  };
}

const graphics = offer(
  "quartz-g8",
  169_990,
  "2026-12-14T11:42:00-03:00",
  "orbital",
  true,
);
const mouse = offer(
  "vector-m2",
  24_990,
  "2026-12-14T12:10:00-03:00",
  "pulso",
  true,
);
const offers: RadarCatalog["offers"] = [
  {
    ...graphics,
    reference: {
      modelId: graphics.modelId,
      storeId: graphics.storeId,
      quantity: 1,
      pixCents: 199_990,
      checkedAt: "2026-12-09T11:20:00-03:00",
      conditional: false,
    },
  },
  offer("nova-x4", 39_990, "2026-12-14T10:37:00-03:00", "pulso"),
  {
    ...mouse,
    reference: {
      modelId: mouse.modelId,
      storeId: mouse.storeId,
      quantity: 1,
      pixCents: 29_990,
      checkedAt: "2026-12-09T09:44:00-03:00",
      conditional: false,
    },
  },
  offer("axis-k75", 57_990, "2026-12-14T09:15:00-03:00"),
  offer("flux-d16", 32_990, "2026-12-14T08:15:00-03:00", "pulso"),
  offer("quartz-g8", 179_990, "2026-12-14T12:17:00-03:00", "pulso"),
];

export function createRadarCatalog(
  scenario: RadarScenario,
  phase: "initial" | "retry" | "verify",
) {
  const data: RadarCatalog = structuredClone({ models, offers, stores });
  switch (scenario) {
    case "failure":
      if (phase === "initial") throw new Error("Falha simulada do Radar");
      return data;
    case "empty-radar":
      return { models: [], offers: [], stores: [] };
    case "partial-radar":
      return {
        ...data,
        offers: data.offers.filter(({ modelId }) => modelId !== "axis-k75"),
      };
    case "expired":
      return {
        ...data,
        offers: data.offers.map((item) => ({
          ...item,
          checkedAt: "2026-12-13T14:00:00-03:00",
        })),
      };
    case "missing-image":
      return {
        ...data,
        models: data.models.map((model) => ({
          ...model,
          illustration: undefined,
        })),
      };
    case "price-change":
      if (phase === "verify")
        return {
          ...data,
          offers: data.offers.map((item) =>
            item.id === graphics.id ? { ...item, pixCents: 202_990 } : item,
          ),
        };
      return data;
    default:
      return data;
  }
}

import { createCatalog } from "./catalog";
import { directStore, offer } from "./stores";

export function savedDiskBuild() {
  const item = {
    modelId: "ssd",
    quantity: 1,
    kind: "component",
    mode: "buy",
    offerId: "oferta-ssd",
  } as const;
  return {
    formatVersion: 1 as const,
    editRevision: 1,
    updatedAt: "2026-12-13T15:00:00.000Z",
    items: [item] as [typeof item],
  };
}
export function diskCatalog(price: number, inStock = true) {
  return {
    stores: [directStore("loja-a", "Loja A")],
    models: [
      {
        kind: "component",
        id: "ssd",
        name: "SSD",
        role: "storage",
        status: "published",
      },
    ],
    offers: [{ ...offer("ssd", 1, price), inStock }],
  };
}

export function headerBuildSamples() {
  return [1, 0, 99, 100].map((size) => ({
    formatVersion: 1,
    editRevision: 0,
    items: Array.from({ length: size }, (_, index) => ({
      modelId: `demo-${index + 1}`,
      kind: "component",
      mode: "buy",
      quantity: 2,
    })),
  }));
}

export function pcAndPeripheralScenario() {
  const catalog = createCatalog("single");
  const tower = catalog.configurations[0];
  if (!tower) throw new Error("Torre ausente");
  const models = [
    ...catalog.models.map(({ id, name, role, included, status }) => ({
      id,
      name,
      kind: "component" as const,
      role,
      included,
      status,
    })),
    {
      id: "mouse",
      kind: "peripheral" as const,
      name: "Mouse",
      status: "published" as const,
    },
  ];
  const pcItems = tower.items.map((item) => ({
    ...item,
    kind: "component" as const,
    mode: "buy" as const,
  }));
  const peripheral = {
    modelId: "mouse",
    quantity: 1,
    kind: "peripheral" as const,
    mode: "buy" as const,
  };
  return {
    budgetCents: 450_000,
    pcItems,
    peripheral,
    slice: {
      models,
      stores: catalog.stores,
      offers: [...catalog.offers, offer("mouse", 1, 85_000)],
    },
  };
}

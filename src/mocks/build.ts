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

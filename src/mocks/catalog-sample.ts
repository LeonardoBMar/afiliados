import { catalogSchema } from "../features/catalog/schemas";
import { createCatalog } from "./catalog";
import { directStore, offer } from "./stores";

export function createCatalogSample() {
  const base = createCatalog();
  const stores = Array.from({ length: 5 }, (_, i) =>
    directStore("sample-" + i, "Loja simulada " + (i + 1)),
  );
  const models = Array.from({ length: 20 }, (_, group) =>
    base.models.map((model) =>
      group === 0
        ? model
        : {
            ...model,
            id: model.id + "-" + group,
            name: model.name + " · Série " + group,
          },
    ),
  ).flat();
  const offers = models.flatMap((model, index) => {
    const original = base.offers.find((o) => o.modelId === model.id);
    const price = original?.pixCents ?? 10000 + index * 101;
    return stores.map(({ id: storeId }, i) => ({
      ...offer(model.id, original?.quantity ?? 1, price + i * 100),
      id: model.id + "-" + storeId,
      storeId,
      url: `https://${storeId}.example.invalid/${model.id}`,
    }));
  });
  return catalogSchema.parse({
    models,
    stores,
    offers,
    configurations: base.configurations,
  });
}

import { expect, it } from "vitest";
import { catalogClock } from "@/mocks/catalog-clock";
import { createMultiSellerCatalog } from "@/mocks/desktop-offers";
import { createSearchQuery, searchSliceSchema } from "./queries";

it("rejeita IDs duplicados entre modelos de busca e componentes da revisão", () => {
  const data = createMultiSellerCatalog();
  const [part] = data.models;
  if (!part) throw new Error("Modelo ausente");
  const slice = {
    ...data,
    models: [part],
    configurations: [],
    offers: [],
    desktopModels: [part],
  };
  expect(searchSliceSchema.safeParse({ ...slice, models: [] }).success).toBe(
    true,
  );
  expect(searchSliceSchema.safeParse(slice).success).toBe(false);
  expect(
    searchSliceSchema.safeParse({
      ...slice,
      models: [],
      desktopModels: [part, part],
    }).success,
  ).toBe(false);
});

it("filtra o vendedor alternativo sem combinar ofertas nem repetir o PC", async () => {
  const data = createMultiSellerCatalog();
  const read = createSearchQuery({
    load: async () => data,
    clock: catalogClock,
  });
  const all = await read("Atlas");
  expect(all.total).toBe(1);
  expect(all.counts.montagem).toEqual({
    "Montado sem sistema": 1,
    "Montado e configurado": 1,
    "Montagem parcial": 1,
  });
  const facets = { montagem: ["Montado e configurado"] };
  const selected = await read("Atlas", undefined, { facets });
  expect(selected.items).toMatchObject([
    { pixCents: 475_000, offerId: "oferta-atlas-g" },
  ]);
  expect(selected.storeCounts.orbital).toBe(0);
  expect(selected.counts.montagem).toEqual(all.counts.montagem);
  expect(
    (await read("Atlas", undefined, { facets, maxPriceCents: 450_000 })).total,
  ).toBe(0);
});

it("combina requisitos na mesma oferta e conta o modelo uma vez por opção", async () => {
  const data = createMultiSellerCatalog();
  const read = createSearchQuery({
    load: async () => data,
    clock: catalogClock,
  });
  const filters = {
    facets: {
      sistema: ["Windows 11 Home"],
      conectividade: ["Wi-Fi"],
      composicao: ["Composição exata"],
    },
  };
  const first = await read("Atlas", undefined, filters);
  expect(first.items).toMatchObject([
    { pixCents: 475_000, otherStoreCount: 1 },
  ]);
  expect(first.counts.conectividade?.["Wi-Fi"]).toBe(1);
  expect(first.counts.tipo?.desktop).toBe(1);
  expect(first.storeCounts.orbital).toBe(0);
  expect(JSON.stringify(first)).not.toMatch(
    /"desktopStore"|"desktopFacets"|"sellerId"|https?:/,
  );
  data.offers.reverse();
  data.desktops[0]?.conditions.reverse();
  expect(await read("Atlas", undefined, filters)).toEqual(first);
  const partner = Object.entries(first.sellerLabels ?? {}).find(([, name]) =>
    name.startsWith("Parceiro Orbital"),
  )?.[0];
  if (!partner) throw new Error("Parceiro ausente");
  const impossible = {
    facets: {
      ...filters.facets,
      vendedor: [partner],
    },
  };
  expect((await read("Atlas", undefined, impossible)).total).toBe(0);
  expect(
    (await read("Atlas", undefined, { minPriceCents: 480000 })).items,
  ).toMatchObject([{ pixCents: 489000 }]);
});

it("mantém a ficha sem estoque e não confunde ausência de ficha com estoque", async () => {
  const data = createMultiSellerCatalog();
  const read = createSearchQuery({
    load: async () => data,
    clock: catalogClock,
  });
  for (const row of data.offers)
    if (row.modelId === "atlas-g") row.inStock = false;
  expect(await read("Atlas")).toMatchObject({ total: 1, stockCount: 0 });
  expect(await read("Atlas", undefined, { inStock: true })).toMatchObject({
    total: 0,
    emptyReason: "stock",
  });
  data.desktops.length = 0;
  expect((await read("Atlas")).total).toBe(0);
});

it("distingue homônimos vendidos em lojas diferentes", async () => {
  const data = createMultiSellerCatalog();
  for (const store of data.stores) {
    store.name = "Mesma loja";
    for (const seller of store.sellers) seller.name = "Mesmo nome";
  }
  const read = createSearchQuery({
    load: async () => data,
    clock: catalogClock,
  });
  const result = await read("Atlas");
  const keys = Object.keys(result.counts.vendedor ?? {});
  expect(keys).toHaveLength(3);
  const prices = [];
  for (const key of keys)
    prices.push(
      (await read("Atlas", undefined, { facets: { vendedor: [key] } })).items[0]
        ?.pixCents,
    );
  expect(prices.sort()).toEqual([449000, 475000, 489000]);
});

import { sliceCatalog } from "./slices";
import { expect, it } from "vitest";
import { createCatalog, referenceTime } from "../../mocks/catalog";
import { marketplace, partnerId } from "../../mocks/stores";
import { storeIdSchema } from "./sellers";
import { catalogSchema } from "./schemas";
import { evaluateTowers, indexOffers } from "./availability";

const now = Date.parse(referenceTime);

function listings() {
  const catalog = createCatalog("single");
  const memory = catalog.offers.find((o) => o.modelId === "memory");
  if (!memory) throw new Error("Memória ausente");
  catalog.stores[0] = marketplace("loja-a", "Loja A", "Parceiro A");
  catalog.offers.push(
    { ...memory, id: "partner", sellerId: partnerId, pixCents: 55000 },
    {
      ...memory,
      id: "repeat",
      url: "https://loja-a.example/repetido",
      pixCents: 53000,
    },
    { ...memory, id: "blocked", inStock: false, pixCents: 1 },
  );
  return { catalog, memory };
}

it("retém a melhor oferta elegível de cada vendedor e conta a plataforma uma vez", () => {
  const { catalog, memory } = listings();
  const parsed = catalogSchema.parse(
    sliceCatalog(catalog, {
      kind: "profile",
      profile: { game: "cs2", priority: "fluidez", resolution: "1080p" },
    }),
  );
  const originalIds = parsed.offers.map((o) => o.id);
  const select = indexOffers(parsed, now);
  const { offers, bestByStore } = select("memory", 2);
  expect(offers.map((o) => o.id)).toEqual(["repeat", "partner"]);
  expect(bestByStore.size).toBe(1);
  expect(bestByStore.get(memory.storeId)?.id).toBe("repeat");
  expect(parsed.offers.map((o) => o.id)).toEqual(originalIds);
});

it("preserva o mesmo vendedor em outra plataforma e indica o melhor anúncio de cada loja", () => {
  const { catalog, memory } = listings();
  const other = storeIdSchema.parse("loja-b");
  catalog.offers.push({
    ...memory,
    storeId: other,
    id: "other",
    pixCents: 54000,
  });
  const { offers, bestByStore } = indexOffers(
    catalogSchema.parse(catalog),
    now,
  )("memory", 2);
  expect(offers.map((o) => o.id)).toEqual(["repeat", "other", "partner"]);
  expect(bestByStore.size).toBe(2);
  expect(bestByStore.get(memory.storeId)?.id).toBe("repeat");
  expect(bestByStore.get(other)?.id).toBe("other");
});

it("mantém condições de entrega, vendedores e quantidades distintos sem somar anúncios", () => {
  const { catalog, memory } = listings();
  catalog.offers.push(
    { ...memory, id: "unit", quantity: 1, pixCents: 20000 },
    { ...memory, id: "delivery", fulfilledBy: "platform", pixCents: 57000 },
    { ...memory, id: "coupon", conditional: true, pixCents: 100 },
  );
  const parsed = catalogSchema.parse(catalog);
  const select = indexOffers(parsed, now);
  expect(select("memory", 1).offers.map((o) => o.id)).toEqual(["unit"]);
  expect(select("memory", 3).offers).toEqual([]);
  expect(select("storage", 1).offers.map((o) => o.id)).toEqual([
    "oferta-storage",
  ]);
  const result = evaluateTowers(
    parsed,
    { game: "cs2", priority: "fluidez", resolution: "1080p" },
    now,
  );
  if (result.status !== "available") throw new Error("Torre ausente");
  const tower = result.towers[0];
  expect(tower?.totalCents).toBe(439000);
  expect(
    tower?.items
      .find((item) => item.model.id === "memory")
      ?.offers.map((o) => o.id),
  ).toEqual(["repeat", "partner", "delivery"]);
});

it("resolve empates por conferência e ID sem favorecer comissão ou ordem", () => {
  const { catalog, memory } = listings();
  const recent = {
    ...memory,
    checkedAt: "2026-12-13T14:59:00Z",
    pixCents: 53000,
  };
  catalog.offers.push(
    { ...recent, id: "z" },
    { ...recent, id: "y", affiliate: true },
  );
  for (const inverted of [false, true]) {
    if (inverted) {
      catalog.offers.reverse();
      for (const listing of catalog.offers)
        listing.affiliate = !listing.affiliate;
    }
    const group = indexOffers(catalog, now)("memory", 2);
    expect(group.offers.map((o) => o.id)).toEqual(["y", "partner"]);
    expect(group.bestByStore.get(memory.storeId)?.id).toBe("y");
  }
});

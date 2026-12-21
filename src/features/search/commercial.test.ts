import { expect, it, vi } from "vitest";
import { catalogClock, expiredAtBoundary } from "../../mocks/catalog";
import { createProductCatalog } from "../../mocks/products";
import { offer, partnerId, marketplace } from "../../mocks/stores";
import { storeIdSchema } from "../catalog/sellers";
import { createSearchQuery } from "./queries";

const second = storeIdSchema.parse("loja-b");
function setup() {
  const data = createProductCatalog();
  const load = vi.fn(async () => data);
  return {
    data,
    load,
    search: createSearchQuery({ load, clock: catalogClock }),
  };
}
it("a seleção da loja recalcula PIX, contagem, teto e ordem sem mudar o catálogo", async () => {
  const { search } = setup();
  const order = { order: "price-asc" };
  const onlyB = { ...order, stores: [second] };
  const all = await search("RTX4060", undefined, order);
  expect(all.items).toMatchObject([
    { id: "gpu-4060", pixCents: 184900, otherStoreCount: 1 },
    { id: "gpu-4060-ti", pixCents: 187500 },
  ]);
  expect((await search("RTX4060", undefined, onlyB)).items).toMatchObject([
    { id: "gpu-4060-ti", pixCents: 187500 },
    {
      id: "gpu-4060",
      store: "Loja B (simulação)",
      pixCents: 189900,
      otherStoreCount: 0,
    },
  ]);
  expect((await search("RTX4060 até 1850", undefined, onlyB)).items).toEqual(
    [],
  );
  expect(await search("RTX4060", undefined, order)).toEqual(all);
});
it("exige cobertura conjunta da torre sem completar pacotes e mantém o preço próprio do PC", async () => {
  const { data, search } = setup();
  const memory = data.offers.find((o) => o.modelId === "memory")!;
  memory.storeId = second;
  const onlyA = { stores: ["loja-a"] };
  const all = { stores: ["loja-a", second] };
  const before = (await search("CS2", undefined, onlyA)).items;
  expect(before.find((i) => i.id === "torre-a")?.pixCents).toBeUndefined();
  expect(before.find((i) => i.id === "atlas-g")?.pixCents).toBe(475000);
  expect(
    (await search("CS2", undefined, all)).items.find((i) => i.id === "torre-a")
      ?.pixCents,
  ).toBe(442000);
  memory.quantity = 1;
  expect(
    (await search("CS2", undefined, all)).items.find((i) => i.id === "torre-a")
      ?.pixCents,
  ).toBeUndefined();
});
it("omite valores vencidos ou bloqueados, separa disponibilidade e faixa, e não conta anúncios como lojas", async () => {
  const { search, data } = setup();
  data.stores[0] = marketplace("loja-a", "Loja A", "Vendedor");
  const base = offer("gpu-4060", 1, 290000);
  data.offers.push(
    { ...base, id: "duplicado" },
    {
      ...base,
      id: "parceiro",
      sellerId: partnerId,
      fulfilledBy: "platform",
      affiliate: true,
      pixCents: 180000,
    },
    { ...base, id: "expirado", checkedAt: expiredAtBoundary, pixCents: 1 },
    { ...base, id: "bloqueado", destinationBlocked: true, pixCents: 2 },
  );
  expect((await search("RTX4060")).items[0]).toMatchObject({
    id: "gpu-4060",
    pixCents: 180000,
    otherStoreCount: 1,
  });
  for (const entry of data.offers)
    if (entry.modelId === "gpu-4060" && entry.pixCents > 2)
      entry.inStock = false;
  expect((await search("RTX4060")).items[0]).toMatchObject({
    id: "gpu-4060",
    pixCents: undefined,
  });
  for (const filters of [
    { inStock: true },
    { offersOnly: true },
    { minPriceCents: 1 },
    { maxPriceCents: 187500 },
  ]) {
    expect(
      (await search("RTX4060", undefined, filters)).items.map((i) => i.id),
    ).toEqual(["gpu-4060-ti"]);
  }
});
it("preserva o modelo exato e prioriza ofertas quando a relevância empata", async () => {
  const { data, search, load } = setup();
  await expect(search("gpu", undefined, { stores: [32] })).rejects.toThrow();
  expect(load).not.toHaveBeenCalled();
  data.offers = data.offers.filter((i) => i.modelId !== "gpu-4060");
  expect((await search("RTX4060")).items[0]?.id).toBe("gpu-4060");
  expect((await search("gpu")).items.at(-1)?.id).toBe("gpu-4060");
});
it("reserva ofertas para modelos com preço próprio", async () => {
  const { search } = setup();
  expect(
    (await search("CS2", undefined, { offersOnly: true })).items.map(
      (item) => item.id,
    ),
  ).toEqual(["atlas-g"]);
});
it("preserva o nome completo antes da disponibilidade entre modelos da mesma família", async () => {
  const { search, data } = setup();
  const model = data.models.find((m) => m.id === "gpu-4060")!;
  data.models.push({
    ...model,
    id: "gpu-4060-asus",
    name: "ASUS GeForce RTX 4060",
  });
  for (const o of data.offers)
    if (o.modelId === model.id) o.modelId = "gpu-4060-asus";
  expect((await search(model.name)).items[0]?.id).toBe(model.id);
});
it("desempata preços ausentes sem depender da ordem da fonte", async () => {
  const { search, data } = setup();
  const options = { stores: ["loja-a"], order: "price-asc" };
  const initial = await search("periféricos", undefined, options);
  data.models.reverse();
  expect((await search("periféricos", undefined, options)).items).toEqual(
    initial.items,
  );
});

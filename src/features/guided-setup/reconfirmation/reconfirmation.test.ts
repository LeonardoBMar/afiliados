import { sellerIdSchema, storeIdSchema } from "@/features/catalog/sellers";
import { sliceCatalog } from "../../catalog/slices";
import { expect, it, vi } from "vitest";
import { createCatalog, catalogClock } from "../../../mocks/catalog";
import { evaluateTowers } from "../../catalog/availability";
import {
  createGuidedReconfirmationQuery,
  presentedTower,
} from "./reconfirmation";

const request = {
  game: "cs2",
  priority: "fluidez",
  resolution: "1080p",
  budgetCents: 450000,
} as const;

function setup() {
  const catalog = createCatalog();
  const availability = evaluateTowers(
    catalog,
    request,
    catalogClock().getTime(),
  );
  const tower =
    availability.status === "available"
      ? availability.towers.find(({ id }) => id === "torre-a")
      : undefined;
  if (!tower) throw new Error("Torre A ausente.");
  const previous = presentedTower(tower, catalog);
  const input = {
    targetPartId: "storage",
    confirmedTotalCents: 442000,
    choices: [
      "cpu",
      "motherboard",
      "memory",
      "storage",
      "powerSupply",
      "case",
    ].map((partId) => ({ partId, offerId: "oferta-" + partId })),
  };
  const memory = catalog.offers.find(({ id }) => id === "oferta-memory");
  if (!memory) throw new Error("Oferta de memória ausente.");
  return { catalog, previous, input, memory };
}

it.each(["seller", "delivery", "suspension"] as const)(
  "interrompe a saída mesmo com preço idêntico após mudança de %s",
  async (change) => {
    const { catalog, previous, input, memory } = setup();
    const store = catalog.stores.find((s) => s.id === memory.storeId);
    const direct = store?.sellers.find((s) => s.id === memory.sellerId);
    if (!store || !direct) throw new Error("Vendedor ausente");
    store.sellers.push({
      id: sellerIdSchema.parse("partner"),
      name: "Parceiro",
      status: "approved",
    });
    if (change === "seller") memory.sellerId = sellerIdSchema.parse("partner");
    if (change === "delivery") memory.fulfilledBy = "platform";
    if (change === "suspension") {
      direct.status = "suspended";
      for (const offer of [...catalog.offers]) {
        if (offer.storeId === store.id)
          catalog.offers.push({
            ...offer,
            id: "partner-" + offer.id,
            sellerId: sellerIdSchema.parse("partner"),
          });
      }
    }
    const check = createGuidedReconfirmationQuery(
      async () => catalog,
      catalogClock,
    );
    expect(await check(request, input, previous)).toMatchObject({
      status: "blocked",
      reason: "conditions-changed",
      changes: expect.arrayContaining([
        {
          partId: "memory",
          reason: change === "suspension" ? "seller-suspended" : change,
        },
      ]),
      recommendation: { configuration: { totalCents: 442000 } },
    });
  },
);

it("atualiza o mínimo sem perder a oferta válida na saída seguinte do mesmo vendedor", async () => {
  const { catalog, previous, input, memory } = setup();
  catalog.offers.push({ ...memory, id: "replacement", pixCents: 54000 });
  const check = createGuidedReconfirmationQuery(
    async () => catalog,
    catalogClock,
  );
  const first = await check(request, input, previous);
  expect(first.status).toBe("approved");
  if (first.status !== "approved") throw new Error("Saída bloqueada");
  expect(first.recommendation.configuration.totalCents).toBe(440000);
  expect(
    first.recommendation.configuration.items
      .find((item) => item.model.id === "memory")
      ?.offers.map((o) => o.id),
  ).toEqual(["replacement", "oferta-memory"]);
  const again = { ...input, targetPartId: "memory" };
  expect(await check(request, again, first.snapshot)).toMatchObject({
    status: "approved",
  });
  memory.inStock = false;
  expect(await check(request, again, first.snapshot)).toMatchObject({
    status: "blocked",
    changes: [{ partId: "memory", reason: "out-of-stock" }],
  });
});

it("interrompe a saída do SSD quando o preço da memória muda", async () => {
  const { catalog, previous, input, memory } = setup();
  memory.pixCents = 57000;
  const check = createGuidedReconfirmationQuery(
    async () => catalog,
    catalogClock,
  );
  expect(await check(request, input, previous)).toMatchObject({
    status: "blocked",
    reason: "conditions-changed",
    changes: [{ partId: "memory", reason: "price" }],
    recommendation: {
      status: "recommended",
      configuration: { totalCents: 443000 },
    },
  });
});

it("rejeita mudanças de preço compensadas entre peças mesmo com total igual", async () => {
  const { catalog, previous, input, memory } = setup();
  const cpu = catalog.offers.find(({ id }) => id === "oferta-cpu");
  if (!cpu) throw new Error("Oferta de processador ausente.");
  cpu.pixCents -= 1000;
  memory.pixCents += 1000;
  const check = createGuidedReconfirmationQuery(
    async () => catalog,
    catalogClock,
  );
  expect(await check(request, input, previous)).toMatchObject({
    status: "blocked",
    reason: "conditions-changed",
    changes: [
      { partId: "cpu", reason: "price" },
      { partId: "memory", reason: "price" },
    ],
    recommendation: { configuration: { totalCents: 442000 } },
  });
});

it.each(["expired", "out-of-stock", "seller-suspended"] as const)(
  "explica a substituição pelo mesmo preço em %s",
  async (reason) => {
    const { catalog, previous, input, memory } = setup();
    catalog.offers.push({
      ...memory,
      id: "nova-memoria",
      storeId: storeIdSchema.parse("loja-b"),
      url: "https://loja-b.example/memory",
    });
    if (reason === "expired") memory.checkedAt = "2026-12-12T15:00:00Z";
    else if (reason === "out-of-stock") memory.inStock = false;
    else memory.sellerSuspended = true;
    const check = createGuidedReconfirmationQuery(
      async () => catalog,
      catalogClock,
    );
    expect(await check(request, input, previous)).toMatchObject({
      status: "blocked",
      reason: "conditions-changed",
      changes: [{ partId: "memory", reason }],
      recommendation: {
        status: "recommended",
        configuration: {
          totalCents: 442000,
          items: expect.arrayContaining([
            expect.objectContaining({
              model: expect.objectContaining({ id: "memory" }),
              offers: [
                expect.objectContaining({
                  id: "nova-memoria",
                  pixCents: 56000,
                }),
              ],
            }),
          ]),
        },
      },
    });
  },
);

it("preserva falta de estoque quando nenhuma torre pode ser comprada", async () => {
  const { catalog, previous, input, memory } = setup();
  catalog.configurations = catalog.configurations.filter(
    ({ id }) => id === previous.id,
  );
  memory.inStock = false;
  const check = createGuidedReconfirmationQuery(
    async () => catalog,
    catalogClock,
  );

  expect(await check(request, input, previous)).toEqual({
    status: "blocked",
    reason: "unavailable",
    recommendation: { status: "unavailable", reason: "no-complete-offers" },
    changes: [{ partId: "memory", reason: "out-of-stock" }],
  });
});

it("bloqueia o carrinho inteiro ao detectar um destino invalidado desde a cotação", async () => {
  const { catalog, previous, input, memory } = setup();
  memory.destinationBlocked = true;
  const check = createGuidedReconfirmationQuery(
    async () => catalog,
    catalogClock,
  );

  expect(await check(request, input, previous)).toEqual({
    status: "blocked",
    reason: "unavailable",
    recommendation: { status: "unavailable", reason: "no-complete-offers" },
    changes: [{ partId: "memory", reason: "destination" }],
  });
});

it("preserva a indisponibilidade sem atribuir retirada quando a versão não consta do catálogo", async () => {
  const { catalog, previous, input } = setup();
  catalog.configurations = [];
  const check = createGuidedReconfirmationQuery(
    async () => catalog,
    catalogClock,
  );

  expect(await check(request, input, previous)).toEqual({
    status: "blocked",
    reason: "unavailable",
    recommendation: { status: "unavailable", reason: "empty-catalog" },
  });
});

it("pede a seleção original junto com candidatas para recuperar a recomendação", async () => {
  const { catalog, previous, input, memory } = setup();
  const load = vi.fn(async (scope: unknown) => sliceCatalog(catalog, scope));
  const read = createGuidedReconfirmationQuery(load, catalogClock);
  const reference = createGuidedReconfirmationQuery(
    async () => catalog,
    catalogClock,
  );
  memory.sourceExpiresAt = "2026-12-13T15:00:00Z";
  expect(await read(request, input, previous)).toEqual(
    await reference(request, input, previous),
  );
  expect(load).toHaveBeenCalledWith({
    kind: "selection",
    profile: { game: "cs2", priority: "fluidez", resolution: "1080p" },
    id: "torre-a",
    revision: 1,
    modelIds: input.choices.map((c) => c.partId),
  });
});

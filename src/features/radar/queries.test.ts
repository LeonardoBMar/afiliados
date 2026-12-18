import { createCatalog, catalogClock } from "@/mocks/catalog";
import { createRadarCatalog } from "@/mocks/radar";
import { describe, expect, it, vi } from "vitest";
import { createRadarQuery, createRadarRevalidation } from "./queries";

const now = "2026-08-06T12:00:00-03:00";
const checkedAt = "2026-08-06T10:00:00-03:00";

function offer(id: string, modelId: string, fields = {}) {
  return {
    id,
    modelId,
    storeId: "loja",
    sellerId: "direct",
    fulfilledBy: "seller",
    quantity: 1,
    url: "https://ofertas.example.invalid/compra",
    affiliate: false,
    pixCents: 4_000,
    checkedAt,
    active: true,
    inStock: true,
    conditional: false,
    ...fields,
  };
}

function catalog(offers = [offer("oferta-ssd", "ssd")]) {
  return {
    stores: [
      {
        id: "loja",
        name: "Loja simulada",
        sellers: [{ id: "direct", name: "Loja", status: "approved" }],
      },
    ],
    models: [
      { id: "ssd", name: "SSD 1 TB", kind: "component", category: "storage" },
      { id: "ram", name: "RAM 16 GB", kind: "component", category: "memory" },
      { id: "gpu", name: "GPU 8 GB", kind: "component", category: "graphics" },
      { id: "mouse", name: "Mouse M2", kind: "peripheral", category: "mouse" },
    ],
    offers,
  };
}

const clock = () => new Date(now);

describe("consulta pública do Radar", () => {
  it("escolhe uma oferta por modelo pelo PIX, depois pela conferência e pelo identificador, sem favorecer comissão", async () => {
    const offers = [
      offer("condicional", "ssd", { pixCents: 10, conditional: true }),
      offer("outra-quantidade", "ssd", { pixCents: 20, quantity: 2 }),
      offer("sem-estoque", "ssd", { pixCents: 25, inStock: false }),
      offer("mais-cara", "ssd", { pixCents: 5_000, affiliate: true }),
      offer("z-afiliada", "ssd", { affiliate: true }),
      offer("antiga", "ssd", { checkedAt: "2026-08-06T09:00:00-03:00" }),
      offer("a-sem-comissao", "ssd"),
    ];
    const list = createRadarQuery(async () => catalog(offers), clock);
    const result = await list({ view: "highlights" });
    expect(result).toMatchObject({
      status: "available",
      cards: [
        {
          model: { id: "ssd" },
          offer: { id: "a-sem-comissao", pixCents: 4_000, affiliate: false },
        },
      ],
    });
    expect(JSON.stringify(result)).not.toContain(
      "https://ofertas.example.invalid",
    );
  });
});

it("prioriza apenas desconto comprovado e limita cada grupo sem completar vagas com o outro", async () => {
  const data = catalog([
    offer("recente", "ram", { checkedAt: "2026-08-06T11:30:00-03:00" }),
    offer("falso-desconto", "gpu", {
      reference: {
        modelId: "gpu",
        storeId: "loja",
        sellerId: "direct",
        quantity: 2,
        pixCents: 60_000,
        checkedAt: "2026-08-03T10:00:00-03:00",
        conditional: false,
      },
    }),
    offer("desconto", "ssd", {
      checkedAt: "2026-08-05T13:00:00-03:00",
      reference: {
        modelId: "ssd",
        storeId: "loja",
        sellerId: "direct",
        quantity: 1,
        pixCents: 5_000,
        checkedAt: "2026-08-03T10:00:00-03:00",
        conditional: false,
      },
    }),
    offer("periferico", "mouse"),
  ]);
  const list = createRadarQuery(async () => data, clock);
  const result = await list({ view: "highlights" });
  expect(
    result.status === "available" && result.cards.map((card) => card.model.id),
  ).toEqual(["ssd", "ram", "mouse"]);
  expect(result.status === "available" && result.cards[0]?.referenceCents).toBe(
    5_000,
  );

  const all = await list({ view: "all" });
  expect(
    all.status === "available" && all.cards.map((card) => card.model.id),
  ).toEqual(["ssd", "ram", "gpu", "mouse"]);
});

it("reconfere vendedor e entrega e bloqueia a suspensão no Radar", async () => {
  const data = catalog();
  const store = data.stores[0];
  const listing = data.offers[0];
  if (!store || !listing) throw new Error("Cadastro ausente");
  const partner = { id: "partner", name: "Parceiro", status: "approved" };
  store.sellers.push(partner);
  const load = async () => data;
  const result = await createRadarQuery(load, clock)({ view: "all" });
  if (result.status !== "available" || !result.cards[0])
    throw new Error("Card ausente");
  const verify = createRadarRevalidation(load, clock);
  const choice = { modelId: "ssd", selection: result.cards[0].selection };
  listing.fulfilledBy = "platform";
  expect(await verify(choice)).toMatchObject({ status: "changed" });
  listing.fulfilledBy = "seller";
  listing.sellerId = "partner";
  expect(await verify(choice)).toMatchObject({
    status: "changed",
    card: { offer: { seller: "Parceiro", fulfilledBy: "seller" } },
  });
  partner.status = "suspended";
  expect(await verify(choice)).toEqual({ status: "unavailable" });
});

it("exige nova escolha quando a melhor oferta muda e confirma a escolha atualizada", async () => {
  let current = catalog();
  const load = async () => current;
  const list = createRadarQuery(load, clock);
  const verify = createRadarRevalidation(load, clock);
  const result = await list({ view: "highlights" });
  if (result.status !== "available") throw new Error("Oferta esperada");
  const card = result.cards[0];
  if (!card) throw new Error("Card esperado");

  current = catalog([offer("oferta-ssd", "ssd", { pixCents: 4_800 })]);
  const changed = await verify({
    modelId: card.model.id,
    selection: card.selection,
  });
  expect(changed).toMatchObject({
    status: "changed",
    card: { offer: { pixCents: 4_800 } },
  });
  if (changed.status !== "changed") throw new Error("Mudança esperada");
  await expect(
    verify({ modelId: card.model.id, selection: changed.card.selection }),
  ).resolves.toEqual({ status: "confirmed" });
});

it("retira a oferta no limite exato de 24 horas, inclusive na saída", async () => {
  const data = catalog([
    offer("limite", "ssd", { checkedAt: "2026-08-05T12:00:00-03:00" }),
  ]);
  let time = new Date("2026-08-06T11:59:59.999-03:00");
  const load = async () => data;
  const list = createRadarQuery(load, () => time);
  const verify = createRadarRevalidation(load, () => time);
  const result = await list({ view: "highlights" });
  if (result.status !== "available") throw new Error("Oferta esperada");
  const card = result.cards[0];
  if (!card) throw new Error("Card esperado");
  time = clock();
  await expect(list({ view: "highlights" })).resolves.toEqual({
    status: "empty",
  });
  await expect(
    verify({ modelId: card.model.id, selection: card.selection }),
  ).resolves.toEqual({ status: "unavailable" });
});

it("valida a entrada antes de consultar e recusa um catálogo inválido", async () => {
  const load = vi.fn(async () =>
    catalog([offer("invalida", "mouse", { storeId: "inexistente" })]),
  );
  const list = createRadarQuery(load, clock);
  await expect(list({ view: "games" })).rejects.toThrow();
  expect(load).not.toHaveBeenCalled();
  await expect(list({ view: "highlights" })).rejects.toThrow(
    "Loja ou modelo inexistente",
  );
});

it("ignora o histórico posterior ou sujeito a condição de pagamento", async () => {
  const base = {
    modelId: "ssd",
    storeId: "loja",
    sellerId: "direct",
    quantity: 1,
    pixCents: 8_000,
    checkedAt: "2026-08-03T10:00:00-03:00",
    conditional: false,
  };
  for (const reference of [
    { ...base, conditional: true },
    { ...base, checkedAt: "2026-08-06T11:00:00-03:00" },
    { ...base, storeId: "outra-loja" },
    { ...base, sellerId: "outro" },
    { ...base, modelId: "gpu" },
  ]) {
    const list = createRadarQuery(
      async () => catalog([offer("observada", "ssd", { reference })]),
      clock,
    );
    const result = await list({ view: "highlights" });
    expect(
      result.status === "available" && result.cards[0]?.referenceCents,
    ).toBeUndefined();
  }
});

it("reconfere a GPU da torre na fonte compartilhada até o vencimento original", async () => {
  const catalog = createCatalog();
  const gpu = catalog.offers.find(({ modelId }) => modelId === "video-b");
  if (!gpu) throw new Error("GPU ausente.");
  let now = catalogClock();
  const clock = () => now;
  const read = createRadarQuery(
    async () => createRadarCatalog("full-radar", "initial", catalog),
    clock,
  );
  const verify = createRadarRevalidation(
    async () => createRadarCatalog("full-radar", "verify", catalog),
    clock,
  );
  const result = await read({ view: "all" });
  const card =
    result.status === "available" &&
    result.cards.find(({ model }) => model.id === "video-b");
  if (!card) throw new Error("GPU ausente no Radar.");
  expect(card.offer.pixCents).toBe(72000);
  const input = { modelId: card.model.id, selection: card.selection };
  await expect(verify(input)).resolves.toEqual({ status: "confirmed" });
  gpu.pixCents++;
  await expect(verify(input)).resolves.toMatchObject({
    status: "changed",
    card: { offer: { pixCents: 72001 } },
  });
  now = new Date("2026-12-14T14:00:00Z");
  await expect(verify(input)).resolves.toEqual({ status: "unavailable" });
});

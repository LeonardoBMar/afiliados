import { expect, it, vi } from "vitest";
import { catalogClock } from "@/mocks/catalog-clock";
import { createGuidedDemoCatalog } from "@/mocks/guided-reconfirmation";
import { createDetailSlice } from "@/mocks/product-detail";
import { directId } from "@/mocks/stores";
import { createProductDetailQuery, offerReference } from "./product-detail";
import { createProductOfferCheck } from "./product-offer-check";
import { sellerIdSchema } from "./sellers";

async function setup(modelId = "quartz-g8") {
  const data = createDetailSlice({ kind: "detail", modelId });
  const load = vi.fn(async () => data);
  const clock = vi.fn(catalogClock);
  const source = { load, clock };
  const detail = await createProductDetailQuery(source)({ modelId });
  if (detail.status !== "available") throw new Error("Detalhe indisponível");
  const row = detail.offers[0];
  const selected = data.offers.find((item) => item.id === row?.offer.id);
  if (!row || !selected) throw new Error("Oferta ausente");
  load.mockClear();
  clock.mockClear();
  return {
    data,
    load,
    clock,
    selected,
    check: createProductOfferCheck(source),
    choice: { modelId, offerId: row.offer.id },
    reference: offerReference(detail, row),
  };
}

it("rejeita URLs, IDs incoerentes e seleções incompletas antes da leitura", async () => {
  const { load, clock, choice, reference, check } = await setup();
  for (const input of [
    null,
    {},
    { modelId: choice.modelId },
    { ...choice, modelId: "storage" },
    { ...choice, modelId: " quartz-g8" },
    { ...choice, offerId: choice.offerId + " " },
    { ...choice, offerId: "outra" },
    { ...choice, url: "https://example.com" },
    { ...choice, selection: reference.row.selection },
  ]) {
    expect(await check(input, reference)).toEqual({ status: "invalid-input" });
  }
  expect(await check(choice, { modelId: choice.modelId })).toEqual({
    status: "invalid-input",
  });
  expect(load).not.toHaveBeenCalled();
  expect(clock).not.toHaveBeenCalled();
});

it("distingue vendedor ao mesmo preço, entrega e alterações privadas sem expor o destino", async () => {
  const { check, choice, reference, selected } = await setup();
  const previous = selected.sellerId;
  selected.sellerId = directId;
  expect(await check(choice, reference)).toMatchObject({
    status: "changed",
    reason: "seller",
    offer: { pixCents: selected.pixCents },
  });
  selected.sellerId = previous;
  selected.fulfilledBy = "seller";
  expect(await check(choice, reference)).toMatchObject({
    status: "changed",
    reason: "delivery",
  });
  selected.fulfilledBy = "platform";
  selected.url += "-novo";
  const result = await check(choice, reference);
  expect(result).toMatchObject({ status: "changed", reason: "destination" });
  expect(JSON.stringify(result)).not.toMatch(
    /https|selection|sellerId|storeId|url/,
  );
});

it.each(["sourceExpiresAt", "promotionEndsAt", "validity"] as const)(
  "aplica %s um milissegundo antes e no limite",
  async (limit) => {
    const { check, choice, reference, selected, clock } = await setup();
    const end =
      limit === "validity"
        ? Date.parse(selected.checkedAt) + 86_400_000
        : catalogClock().getTime();
    if (limit !== "validity") selected[limit] = new Date(end).toISOString();
    clock
      .mockReturnValueOnce(new Date(end - 1))
      .mockReturnValueOnce(new Date(end));
    expect(await check(choice, reference)).toMatchObject({
      status: "confirmed",
    });
    expect(await check(choice, reference)).toEqual({ status: "unavailable" });
  },
);

it("não substitui a escolhida por uma equivalente mais barata nem confirma condição inelegível", async () => {
  const { check, choice, reference, selected, data } = await setup();
  data.offers.push({
    ...selected,
    id: "concorrente",
    pixCents: selected.pixCents - 1,
  });
  expect(await check(choice, reference)).toMatchObject({
    status: "confirmed",
    offer: { id: choice.offerId },
  });
  for (const change of [
    { inStock: false },
    { sellerSuspended: true },
    { quantity: 2 },
    { conditional: true },
    { destinationBlocked: true },
  ]) {
    const original = { ...selected };
    Object.assign(selected, change);
    expect(await check(choice, reference)).toEqual({ status: "unavailable" });
    Object.assign(selected, original, {
      sellerSuspended: false,
      destinationBlocked: false,
    });
  }
});

it("recupera falha da fonte sem vazar dados e reconsulta a variante correta", async () => {
  const { check, choice, reference, load, data, clock, selected } =
    await setup("storage");
  load
    .mockRejectedValueOnce(new Error("credencial"))
    .mockResolvedValueOnce({ ...data, offers: [], modelId: "" })
    .mockResolvedValueOnce({ ...data, modelId: "storage-2" });
  clock.mockReturnValueOnce(new Date(NaN));
  for (let i = 0; i < 4; i++)
    expect(await check(choice, reference)).toEqual({ status: "failure" });
  expect(await check(choice, reference)).toMatchObject({ status: "confirmed" });
  expect(load).toHaveBeenLastCalledWith({ kind: "detail", modelId: "storage" });
  selected.modelId = "storage-2";
  expect(await check(choice, reference)).toEqual({ status: "unavailable" });
});

it.each([
  ["price-increases-on-exit", "price-increased"],
  ["price-decreases-on-exit", "price-decreased"],
  ["same-price-new-store", "store"],
  ["affiliate-status-changes", "affiliate"],
  ["destination-changes-on-exit", "destination"],
  ["offer-renewed-on-exit", "confirmed"],
  ["cheaper-unselected-offer", "confirmed"],
] as const)(
  "reaproveita o cenário do Guiado %s para uma unidade",
  async (scenario, expected) => {
    const modelId = "memory";
    function slice(stage: "initial" | "exit") {
      const data = createGuidedDemoCatalog(scenario, stage);
      const offers = data.offers
        .filter((item) => item.modelId === modelId)
        .map((item) => ({ ...item, quantity: 1 }));
      return { ...data, offers, configurations: [], images: [], modelId };
    }
    const source = { load: async () => slice("initial"), clock: catalogClock };
    const detail = await createProductDetailQuery(source)({ modelId });
    if (detail.status !== "available") throw new Error("Memória ausente");
    const row = detail.offers.find((item) => item.offer.id === "oferta-memory");
    if (!row) throw new Error("Oferta ausente");
    const check = createProductOfferCheck({
      ...source,
      load: async () => slice("exit"),
    });
    const result = await check(
      { modelId, offerId: row.offer.id },
      offerReference(detail, row),
    );
    expect(result).toMatchObject(
      expected === "confirmed"
        ? { status: expected, offer: { id: row.offer.id } }
        : { status: "changed", reason: expected },
    );
  },
);

it("interrompe quando a capacidade muda mesmo com anúncio, nome e preço iguais", async () => {
  const { data, check, choice, reference } = await setup("storage");
  const drive = data.models.find((model) => model.id === choice.modelId);
  if (!drive || !("role" in drive) || drive.role !== "storage")
    throw new Error("SSD ausente");
  drive.capacityGb = 2000;
  expect(await check(choice, reference)).toMatchObject({
    status: "changed",
    reason: "variant",
  });
});

it("identifica a troca entre vendedores homônimos da plataforma", async () => {
  const { data, selected, check, choice, reference } = await setup();
  const platform = data.stores.find((store) => store.id === selected.storeId);
  const seller = platform?.sellers.find(
    (item) => item.id === selected.sellerId,
  );
  if (!platform || !seller) throw new Error("Vendedor ausente");
  selected.sellerId = sellerIdSchema.parse("homonimo");
  platform.sellers.push({ ...seller, id: selected.sellerId });
  expect(await check(choice, reference)).toMatchObject({
    status: "changed",
    reason: "seller",
  });
});
it("bloqueia mudança de switch sem confundir atualização da fonte com alteração técnica", async () => {
  const { data, check, choice, reference } = await setup("axis-k75");
  const model = data.models.find((item) => item.id === choice.modelId);
  if (!model || "role" in model || "role" in reference.model)
    throw new Error("Teclado ausente");
  const source = { kind: "manual" as const, reference: "Ficha" };
  reference.model.technical = { switchType: { value: "Linear", source } };
  model.technical = {
    switchType: {
      value: "Linear",
      source: { ...source, reference: "Nova ficha" },
    },
  };
  expect(await check(choice, reference)).toMatchObject({ status: "confirmed" });
  model.technical.switchType = { value: "Tátil", source };
  expect(await check(choice, reference)).toMatchObject({
    status: "changed",
    reason: "variant",
  });
});
it("distingue um layout textual de um estado sem evidência", async () => {
  const { data, check, choice, reference } = await setup("axis-k75");
  const model = data.models.find((item) => item.id === choice.modelId);
  if (!model || "role" in model || "role" in reference.model)
    throw new Error("Teclado ausente");
  reference.model.technical = {
    layout: {
      value: "unknown",
      source: { kind: "manual", reference: "Ficha" },
    },
  };
  model.technical = { layout: { state: "unknown" } };
  expect(await check(choice, reference)).toMatchObject({
    status: "changed",
    reason: "variant",
  });
});

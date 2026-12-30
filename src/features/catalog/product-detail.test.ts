import { expect, it, vi } from "vitest";
import { catalogClock } from "@/mocks/catalog-clock";
import { graphicsEvidence } from "@/mocks/offer-evidence";
import { createDetailSlice } from "@/mocks/product-detail";
import { createProductCatalog } from "@/mocks/products";
import { createStorageVariantCatalog } from "@/mocks/storage-variants";
import { createProductDetailQuery } from "./product-detail";

const target = { modelId: "storage-2" };
const change = { ...target, originModelId: "storage" };

function slice() {
  return { ...createStorageVariantCatalog(), ...target, images: [] };
}

it("rejeita IDs e parâmetros inválidos antes de consultar a fonte", async () => {
  const load = vi.fn();
  const query = createProductDetailQuery({ load, clock: catalogClock });
  for (const input of [
    null,
    {},
    { modelId: " " },
    { ...target, originModelId: 1 },
    { ...target, url: "externo" },
    { ...target, kind: "search" },
  ])
    expect(await query(input)).toEqual({ status: "invalid-input" });
  expect(load).not.toHaveBeenCalled();
});

it("separa troca de variante da leitura direta após a retirada da origem", async () => {
  const data = slice();
  const origin = data.models.find((m) => m.id === "storage");
  if (!origin) throw new Error("SSD ausente");
  const load = vi.fn(async () => data);
  const query = createProductDetailQuery({ load, clock: catalogClock });
  expect(await query(change)).toMatchObject({
    status: "available",
    model: { id: "storage-2", capacityGb: 2000 },
    offers: [{ offer: { id: "nova-2" } }],
  });
  expect(load).toHaveBeenCalledWith({ kind: "detail", ...change });
  origin.status = "archived";
  expect(await query(change)).toEqual({ status: "not-found" });
  expect(await query(target)).toMatchObject({
    status: "available",
    variants: [{ id: "storage-2" }],
  });
  expect(load).toHaveBeenLastCalledWith({ kind: "detail", ...target });
});

it("oculta modelos não publicados e ofertas vencidas sem apagar a ficha", async () => {
  const data = slice();
  const model = data.models.find((m) => m.id === target.modelId);
  if (!model) throw new Error("SSD ausente");
  model.hardwareRevision = "R2";
  function clock() {
    return new Date(catalogClock().getTime() + 86_400_000);
  }
  const query = createProductDetailQuery({ load: async () => data, clock });
  expect(await query(target)).toMatchObject({
    status: "no-price",
    model: { hardwareRevision: "R2" },
    offers: [],
  });
  model.status = "draft";
  expect(await query(target)).toEqual({ status: "not-found" });
});

it("separa falha de leitura de respostas inválidas ou de outro modelo", async () => {
  const load = vi
    .fn()
    .mockRejectedValueOnce(new Error("interno"))
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ ...slice(), modelId: "storage" })
    .mockResolvedValueOnce({
      ...slice(),
      images: [{ src: "https://loja.example" }],
    });
  const query = createProductDetailQuery({ load, clock: catalogClock });
  expect(await query(target)).toEqual({ status: "unavailable" });
  for (let i = 0; i < 3; i++)
    expect(await query(target)).toEqual({ status: "invalid-response" });
});

it("ignora quantidade divergente e não serializa a auditoria da oferta", async () => {
  const data = slice();
  const listing = data.offers.find((row) => row.modelId === target.modelId);
  if (!listing) throw new Error("Oferta ausente");
  listing.confirmedBy = "interno";
  listing.observationId = "interno";
  listing.origin = "interno";
  data.offers.push({ ...listing, id: "duas", quantity: 2, pixCents: 1 });
  const query = createProductDetailQuery({
    load: async () => data,
    clock: catalogClock,
  });
  const result = await query(target);
  expect(result).toMatchObject({
    status: "available",
    offers: [{ offer: { id: listing.id } }],
  });
  expect(JSON.stringify(result)).not.toMatch(/interno|https?:/);
});

it("aceita a galeria local autorizada da variante e rejeita a foto da origem", async () => {
  const photo = {
    kind: "photo",
    modelId: target.modelId,
    src: "/imagens/produtos/ssd-frente.webp",
    source: "Fabricante simulado",
    rights: "authorized",
  };
  const images = [photo, { ...photo, src: "/imagens/produtos/ssd-verso.webp" }];
  const query = createProductDetailQuery({
    load: async () => ({ ...slice(), images }),
    clock: catalogClock,
  });
  expect(await query(change)).toMatchObject({ status: "available", images });
  photo.modelId = change.originModelId;
  expect(await query(change)).toEqual({ status: "invalid-response" });
  photo.modelId = target.modelId;
  photo.rights = "unknown";
  expect(await query(target)).toEqual({ status: "invalid-response" });
  photo.rights = "authorized";
  photo.src = "/imagens/produtos/../privado.webp";
  expect(await query(target)).toEqual({ status: "invalid-response" });
});

it.each([false, true])(
  "vincula o cupom à oferta e a mínima à série comparável, inversão %s",
  async (reverse) => {
    const data = createProductCatalog();
    const { modelId, evidence, proofs } = graphicsEvidence(data.offers);
    if (reverse) evidence.reverse();
    const query = createProductDetailQuery({
      load: async () => ({ ...data, modelId, evidence, images: [] }),
      clock: catalogClock,
    });
    expect(await query({ modelId })).toMatchObject({
      status: "available",
      offers: [
        { offer: { pixCents: 184_900 }, benefits: ["cupom"] },
        {
          offer: { pixCents: 189_900 },
          benefits: ["cupom", "minima-30"],
          coverage: "Lojas monitoradas",
        },
      ],
    });
    for (const proof of proofs)
      proof.coupon.expiresAt = catalogClock().toISOString();
    const expired = await query({ modelId });
    if (expired.status !== "available") throw new Error("Produto indisponível");
    expect(expired.offers[0]).not.toHaveProperty("benefits");
    expect(expired.offers[1]).toMatchObject({ benefits: ["minima-30"] });
  },
);

it("desempata por identificação sem comissão e remove vendedores suspensos e preços vencidos", async () => {
  const data = createProductCatalog();
  const modelId = "gpu-4060";
  const offers = data.offers.filter((row) => row.modelId === modelId);
  const [first, second] = offers;
  if (!first || !second) throw new Error("Duas lojas necessárias");
  second.pixCents = first.pixCents;
  first.id = "a";
  second.id = "b";
  const query = createProductDetailQuery({
    load: async () => ({ ...data, modelId, images: [] }),
    clock: catalogClock,
  });
  for (const affiliate of [false, true]) {
    first.affiliate = affiliate;
    second.affiliate = !affiliate;
    data.offers.reverse();
    expect(await query({ modelId })).toMatchObject({
      offers: [{ offer: { id: first.id } }, { offer: { id: second.id } }],
    });
  }
  second.checkedAt = "2026-12-13T14:30:00Z";
  expect(await query({ modelId })).toMatchObject({
    offers: [{ offer: { id: second.id } }, { offer: { id: first.id } }],
  });
  first.sellerSuspended = true;
  expect(await query({ modelId })).toMatchObject({
    offers: [{ offer: { id: second.id } }],
  });
  second.sourceExpiresAt = catalogClock().toISOString();
  expect(await query({ modelId })).toMatchObject({
    status: "no-price",
    offers: [],
  });
});

it("agrupa pelo ID da plataforma e mantém seleção, entrega distinta e deduplicação", async () => {
  const data = createProductCatalog();
  const modelId = "gpu-4060";
  const first = data.offers.find((row) => row.modelId === modelId);
  if (!first) throw new Error("Oferta ausente");
  for (const store of data.stores) store.name = "Loja homônima";
  data.offers.push(
    { ...first, id: "repetida", pixCents: 185_000 },
    { ...first, id: "plataforma", fulfilledBy: "platform", pixCents: 191_000 },
  );
  data.offers.reverse();
  const query = createProductDetailQuery({
    load: async () => ({ ...data, modelId, images: [] }),
    clock: catalogClock,
  });
  const result = await query({ modelId });
  if (result.status !== "available") throw new Error("Produto indisponível");
  const [primary, other, alternative] = result.offers;
  expect(result.offers.map((row) => row.offer.pixCents)).toEqual([
    184_900, 189_900, 191_000,
  ]);
  expect(result.offerGroups).toEqual([
    { best: primary, others: [alternative] },
    { best: other, others: [] },
  ]);
  expect(alternative?.offer.id).toBe("plataforma");
  expect(alternative?.selection).not.toBe(primary?.selection);
});

function desktopQuery(modelId: string, scenario?: "out-of-stock" | "failure") {
  const data = async () =>
    createDetailSlice({ kind: "detail", modelId }, scenario);
  return createProductDetailQuery({ load: data, clock: catalogClock })({
    modelId,
  });
}

it("alinha preço, garantia e prontidão à oferta resolvida de cada vendedor", async () => {
  const result = await desktopQuery("atlas-g");
  expect(result.status).toBe("available");
  if (result.status !== "available") return;
  expect(result.desktop?.choices[0]?.condition.bundle.mouse).toEqual({
    status: "included",
    modelId: "vector-m2",
    description: "Vector M2 Wireless",
  });
  expect(result.offers.map((row) => row.offer.pixCents)).toEqual([
    449_000, 475_000, 489_000,
  ]);
  expect(
    result.desktop?.choices.map((choice) => choice.condition.offerId),
  ).toEqual(result.offers.map((row) => row.offer.id));
  expect(
    result.desktop?.choices.map((choice) => [
      choice.condition.assembly.status,
      choice.readyToUse,
      Boolean(choice.condition.warranty),
    ]),
  ).toEqual([
    ["without-os", false, false],
    ["configured", true, true],
    ["partial-assembly", false, false],
  ]);
});

it("distingue versão variável, esgotamento e falha da fonte", async () => {
  expect(await desktopQuery("atlas-g-flex")).toMatchObject({
    status: "available",
    offers: [{ offer: { pixCents: 429_000 } }],
    desktop: {
      facts: { composition: "Composição variável" },
      choices: [{ readyToUse: false }],
    },
  });
  expect(await desktopQuery("atlas-g", "out-of-stock")).toMatchObject({
    status: "no-price",
    desktop: { choices: [] },
  });
  expect(await desktopQuery("atlas-g", "failure")).toEqual({
    status: "unavailable",
  });
});

it("não publica garantia ou conteúdo do pacote sem comprovação do vendedor", async () => {
  const modelId = "atlas-g";
  const data = createDetailSlice({ kind: "detail", modelId });
  if (!("desktop" in data)) throw new Error("Ficha de PC ausente");
  const conditions = data.desktop.conditions.map((condition) => ({
    ...condition,
    source: undefined,
  }));
  const query = createProductDetailQuery({
    load: async () => ({ ...data, desktop: { ...data.desktop, conditions } }),
    clock: catalogClock,
  });
  const result = await query({ modelId });
  if (result.status !== "available") throw new Error("Oferta ausente");
  expect(
    result.desktop?.choices.some((choice) => choice.condition.warranty),
  ).toBe(false);
  expect(result.desktop?.choices[0]?.condition.bundle).toEqual({
    monitor: { status: "unknown" },
    keyboard: { status: "unknown" },
    mouse: { status: "unknown" },
  });
});

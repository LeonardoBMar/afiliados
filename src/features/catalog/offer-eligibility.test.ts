import { expect, it } from "vitest";
import { createCatalog } from "../../mocks/catalog";
import { readCatalog } from "./read";
import { eligibleOffers, isOfferValid } from "./availability";
import { confirmOfferObservation } from "./offer-observation";
import { offerSchema } from "./schemas";

const checkedAt = "2026-12-12T13:00:00-03:00";
const conditions = {
  id: "oferta-memoria",
  modelId: "memoria",
  storeId: "loja-a",
  sellerId: "direct",
  fulfilledBy: "seller" as const,
  quantity: 2,
  url: "https://loja-a.example/memoria",
  affiliate: false,
  pixCents: 56000,
  checkedAt,

  inStock: true,
  conditional: false,
};

const offer = { ...conditions, active: true };

it("reler o catálogo preserva a observação e não prolonga o PIX do vendedor", async () => {
  const source = createCatalog("single");
  const listing = source.offers[0];
  if (!listing) throw new Error("Oferta ausente");
  const observation = {
    observationId: "manual-1",
    origin: "manual",
    confirmedBy: "editor-1",
    checkedAt: "2026-12-13T14:00:00Z",
    sourceExpiresAt: "2026-12-13T16:00:00Z",
  };
  Object.assign(listing, observation);
  const deadline = Date.parse(observation.sourceExpiresAt);
  for (const time of [deadline - 1, deadline]) {
    const { catalog, now } = await readCatalog({
      load: async () => source,
      clock: () => new Date(time),
    });
    expect(catalog.offers[0]).toMatchObject({
      id: "oferta-cpu",
      sellerId: "direct",
      ...observation,
    });
    expect(eligibleOffers(catalog, now).some((o) => o.id === listing.id)).toBe(
      time < deadline,
    );
  }
});
it.each([
  [
    "fonte",
    "2026-12-12T17:00:00Z",
    "2026-12-12T18:00:00Z",
    "2026-12-12T17:00:00Z",
  ],
  [
    "promoção",
    "2026-12-12T18:00:00Z",
    "2026-12-12T17:00:00Z",
    "2026-12-12T17:00:00Z",
  ],
  [
    "24 horas",
    "2026-12-14T17:00:00Z",
    "2026-12-14T18:00:00Z",
    "2026-12-13T16:00:00Z",
  ],
] as const)(
  "vence no primeiro limite, imposto por %s",
  (_, sourceExpiresAt, promotionEndsAt, endsAt) => {
    const candidate = offerSchema.parse({
      ...offer,
      sourceExpiresAt,
      promotionEndsAt,
    });
    const limit = Date.parse(endsAt);

    expect(isOfferValid(candidate, limit - 1)).toBe(true);
    expect(isOfferValid(candidate, limit)).toBe(false);
  },
);

it("a vigência começa no instante da confirmação", () => {
  const candidate = offerSchema.parse(offer);
  const observed = Date.parse(checkedAt);

  expect(isOfferValid(candidate, observed - 1)).toBe(false);
  expect(isOfferValid(candidate, observed)).toBe(true);
});

it("retira a oferta de um vendedor suspenso mesmo com preço recém-confirmado", () => {
  const candidate = offerSchema.parse({ ...offer, sellerSuspended: true });

  expect(isOfferValid(candidate, Date.parse(checkedAt))).toBe(false);
});

it("exclui o destino inválido sem rejeitar o catálogo inteiro", () => {
  const candidate = offerSchema.parse({ ...offer, url: "sem endereço" });

  expect(isOfferValid(candidate, Date.parse(checkedAt))).toBe(false);
});

it("bloqueia um endereço bem formado após a invalidação confirmada do destino", () => {
  const candidate = offerSchema.parse({ ...offer, destinationBlocked: true });

  expect(isOfferValid(candidate, Date.parse(checkedAt))).toBe(false);
});

it("renova o mesmo preço com uma observação comercial completa e autorizada", () => {
  const current = offerSchema.parse({
    ...offer,
    observationId: "conferencia-1",
  });
  const confirmedAt = "2026-12-13T16:00:00Z";

  const now = Date.parse(confirmedAt);
  const next = confirmOfferObservation(
    current,
    {
      ...conditions,
      observationId: "conferencia-2",
      authorized: true,
      origin: "manual",
      confirmedBy: "editor-1",
      checkedAt: confirmedAt,
    },
    now,
  );

  expect(isOfferValid(current, now)).toBe(false);
  expect(isOfferValid(next, now)).toBe(true);
  expect(next).toMatchObject({ checkedAt: confirmedAt, pixCents: 56000 });
});

it("preserva a observação confiável se uma candidata trouxer destino incompleto", () => {
  const current = offerSchema.parse({
    ...offer,
    observationId: "conferencia-1",
  });
  const confirmedAt = "2026-12-12T17:00:00Z";

  const now = Date.parse(confirmedAt);
  const next = confirmOfferObservation(
    current,
    {
      ...conditions,
      observationId: "conferencia-2",
      authorized: true,
      origin: "manual",
      confirmedBy: "editor-1",
      checkedAt: confirmedAt,
      url: "",
    },
    now,
  );

  expect(next).toEqual(current);
  expect(isOfferValid(next, now)).toBe(true);
});

it.each([
  ["repetição do arquivo", { observationId: "conferencia-1" }],
  ["evento atrasado", { checkedAt: "2026-12-12T15:59:59Z" }],
  ["instante futuro", { checkedAt: "2026-12-13T16:00:00.001Z" }],
  ["preço ausente", { pixCents: undefined }],
  ["fonte sem autorização", { authorized: false }],
  ["outra oferta", { id: "outra-oferta" }],
  ["outra plataforma", { storeId: "loja-b" }],
  ["outro vendedor da plataforma", { sellerId: "partner" }],
  ["mesmo instante em outro fuso", { checkedAt: "2026-12-12T16:00:00Z" }],
  ["outra variante", { modelId: "memoria-diferente" }],
  ["outra quantidade", { quantity: 1 }],
] as const)("a validade original expira mesmo após %s", (_, change) => {
  const current = offerSchema.parse({
    ...offer,
    observationId: "conferencia-1",
  });

  const now = Date.parse("2026-12-13T16:00:00Z");
  const next = confirmOfferObservation(
    current,
    {
      ...conditions,
      observationId: "conferencia-2",
      authorized: true,
      origin: "manual",
      confirmedBy: "editor-1",
      checkedAt: "2026-12-12T17:00:00Z",
      ...change,
    },
    now,
  );

  expect(isOfferValid(next, now)).toBe(false);
  expect(next.checkedAt).toBe(checkedAt);
});

it("não renova um arquivo já confirmado antes da observação atual", () => {
  const a = offerSchema.parse({ ...offer, observationId: "a" });
  const now = Date.parse("2026-12-12T18:00:00Z");
  const data = {
    ...conditions,
    authorized: true,
    origin: "manual",
    confirmedBy: "editor-1",
  };
  const b = confirmOfferObservation(
    a,
    { ...data, observationId: "b", checkedAt: "2026-12-12T17:00:00Z" },
    now,
  );
  expect(b.observationId).toBe("b");
  expect(
    confirmOfferObservation(
      b,
      { ...data, observationId: "a", checkedAt: new Date(now).toISOString() },
      now,
    ),
  ).toEqual(b);
});

it("renova o preço sem perder bloqueios ou o histórico de observações", () => {
  const current = offerSchema.parse({
    ...offer,
    active: false,
    destinationBlocked: true,
    sellerSuspended: true,
    previousObservationIds: ["a"],
    observationId: "b",
  });
  const next = confirmOfferObservation(
    current,
    {
      ...conditions,
      observationId: "c",
      authorized: true,
      origin: "manual",
      confirmedBy: "editor-1",
      checkedAt: "2026-12-12T16:00:00.001Z",
      pixCents: 54000,
    },
    Date.parse("2026-12-12T16:00:00.001Z"),
  );

  expect(next).toMatchObject({
    observationId: "c",
    previousObservationIds: ["a", "b"],
    active: false,
    sellerSuspended: true,
    destinationBlocked: true,
    pixCents: 54000,
  });
  expect(next).not.toHaveProperty("authorized");
  expect(current.previousObservationIds).toEqual(["a"]);
});

it("aceita a primeira confirmação sem inventar um identificador anterior", () => {
  const current = offerSchema.parse(offer);
  const confirmedAt = "2026-12-12T17:00:00Z";
  const next = confirmOfferObservation(
    current,
    {
      ...conditions,
      observationId: "primeira",
      authorized: true,
      origin: "manual",
      confirmedBy: "editor-1",
      checkedAt: confirmedAt,
    },
    Date.parse(confirmedAt),
  );

  expect(next.observationId).toBe("primeira");
  expect(next.previousObservationIds).toBeUndefined();
});

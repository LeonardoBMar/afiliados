import "server-only";
import { expect, it, vi } from "vitest";
import { offerReference } from "@/features/catalog/product-detail";
import {
  prioritizeSearchOffer,
  readDesktopConversion,
  checkProductOffer,
  readProduct,
  verifyProductExit,
} from "./dal";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/env/server", () => ({ isDevelopment: true }));

it("rejeita separadores, espaços e cenários ambíguos", async () => {
  for (const id of [" gpu-4060", "gpu-4060 ", "gpu/4060", "gpu\\4060", " "])
    expect(await readProduct(id, "falha")).toEqual({ status: "invalid-input" });
  for (const scenario of ["outro", ["falha", "falha"]])
    expect(await readProduct("gpu-4060", scenario)).toEqual({
      status: "invalid-input",
    });
});

it("isola as simulações e recupera a leitura normal", async () => {
  for (const scenario of ["sem-estoque", "vencida"])
    expect(await readProduct("gpu-4060", scenario)).toMatchObject({
      status: "no-price",
      offers: [],
    });
  expect(await readProduct("gpu-4060", "sem-imagem")).toMatchObject({
    images: [],
  });
  expect(await readProduct("gpu-4060", "falha")).toEqual({
    status: "unavailable",
  });
  expect(await readProduct("gpu-4060", undefined)).toMatchObject({
    status: "available",
  });
});

it("reconsulta a alternativa do marketplace sem revelar a referência nem o destino", async () => {
  const modelId = "quartz-g8";
  const detail = await readProduct(modelId, "marketplace");
  if (detail.status !== "available") throw new Error("Produto ausente");
  const row = detail.offerGroups[0]?.others[0];
  if (!row) throw new Error("Alternativa ausente");
  const choice = { modelId, offerId: row.offer.id };
  const reference = offerReference(detail, row);
  expect(await checkProductOffer(choice, reference, "marketplace")).toEqual({
    status: "confirmed",
    offer: row.offer,
  });
  expect(await checkProductOffer(choice, reference, "vencida")).toEqual({
    status: "unavailable",
  });
  expect(await checkProductOffer(choice, reference, "falha")).toEqual({
    status: "failure",
  });
  expect(await checkProductOffer(choice, reference, "outro")).toEqual({
    status: "invalid-input",
  });
});

it("reconstrói no servidor a oferta exibida na simulação e autoriza só o destino interno", async () => {
  const choice = { modelId: "quartz-g8", offerId: "quartz-g8-orbital" };
  expect(await verifyProductExit(choice)).toEqual({
    ...choice,
    status: "confirmed",
    affiliate: true,
    destination: "/produto/saida-simulada",
  });
  for (const invalid of [
    { ...choice, url: "https://example.com" },
    { ...choice, selection: "privada" },
    { ...choice, scenario: "desconhecido" },
    {},
  ])
    expect(await verifyProductExit(invalid)).toEqual({
      status: "invalid-input",
    });
  expect(
    await verifyProductExit({ ...choice, offerId: "inexistente" }),
  ).toEqual({ status: "unavailable" });
});
it.each([
  ["vendedor", "seller"],
  ["preco", "price-increased"],
  ["destino", "destination"],
  ["afiliacao", "affiliate"],
] as const)("exige nova escolha após mudança de %s", async (change, reason) => {
  const choice = { modelId: "quartz-g8", offerId: "quartz-g8-orbital" };
  expect(
    await verifyProductExit({ ...choice, scenario: "troca-" + change }),
  ).toEqual({ status: "changed", reason });
  expect(
    await verifyProductExit({ ...choice, scenario: "atual-" + change }),
  ).toMatchObject({ status: "confirmed" });
});

const desktop = { modelId: "atlas-g", offerId: "oferta-atlas-g" };
it("reconfere o conjunto inteiro e rejeita preço ou oferta de outro modelo", async () => {
  expect(await verifyProductExit(desktop)).toEqual({
    ...desktop,
    status: "confirmed",
    affiliate: false,
    destination: "/produto/saida-simulada",
  });
  expect(await verifyProductExit({ ...desktop, pixCents: 100 })).toEqual({
    status: "invalid-input",
  });
  expect(
    await verifyProductExit({ ...desktop, offerId: "quartz-g8-orbital" }),
  ).toEqual({ status: "unavailable" });
});

it("exige ciência da montagem parcial no servidor", async () => {
  const partial = { ...desktop, offerId: "oferta-atlas-g-loja-b" };
  expect(await verifyProductExit(partial)).toEqual({ status: "invalid-input" });
  expect(
    await verifyProductExit({ ...partial, acceptedPartialAssembly: true }),
  ).toMatchObject({ status: "confirmed" });
});

it.each([
  ["variante", "variant"],
  ["vendedor", "seller"],
  ["preco", "price-increased"],
  ["afiliacao", "affiliate"],
  ["destino", "destination"],
] as const)(
  "interrompe e reconfere o PC após troca de %s",
  async (change, reason) => {
    const choice = { ...desktop, offerId: "oferta-atlas-g-orbital" };
    expect(
      await verifyProductExit({ ...choice, scenario: "troca-" + change }),
    ).toEqual({ status: "changed", reason });
    expect(
      await verifyProductExit({ ...choice, scenario: "atual-" + change }),
    ).toMatchObject({ status: "confirmed" });
  },
);

it("reconfere a oferta da ficha sem substituir vendedor, revisão ou preço", async () => {
  const origin = { kind: "desktop", id: "atlas-g", revision: 1 };
  for (const [offerId, priceCents] of [
    ["oferta-atlas-g-orbital", 449000],
    ["oferta-atlas-g", 475000],
    ["oferta-atlas-g-loja-b", 489000],
  ] as const) {
    const ref = { origin, offerId };
    expect(
      (await readDesktopConversion(ref, undefined))?.desktop,
    ).toMatchObject({
      priceCents,
    });
  }
  const chosen = { origin, offerId: "oferta-atlas-g-orbital" };
  for (const scenario of [
    "troca-variante",
    "troca-preco",
    "troca-vendedor",
    "invalido",
  ])
    expect(await readDesktopConversion(chosen, scenario)).toBeUndefined();
  expect(
    await readDesktopConversion({ ...chosen, offerId: "ausente" }, undefined),
  ).toBeUndefined();
  expect(
    await readDesktopConversion(
      { ...chosen, origin: { ...origin, revision: 2 } },
      undefined,
    ),
  ).toBeUndefined();
});

it("mantém uma única loja ao destacar uma condição que deixou de ser a menor", async () => {
  const product = await readProduct("vector-m2", "marketplace");
  if (product.status !== "available") throw new Error("Mouse sem ofertas");
  const group = product.offerGroups.find(
    (row) => row.best.offer.store === "Orbital Hardware",
  );
  const direct = group?.others[0];
  if (!direct) throw new Error("Oferta direta ausente");
  const detail = prioritizeSearchOffer(product, direct.selection);
  expect(detail.offerGroups.map((row) => row.best.offer.store)).toEqual([
    "Orbital Hardware",
    "Pulso Digital",
  ]);
  expect(detail.offerGroups[0]?.best.offer.directSale).toBe(true);
  expect(detail.offerGroups[0]?.others.map((row) => row.offer.seller)).toEqual([
    "Parceiro Orbital",
  ]);
  expect(prioritizeSearchOffer(product, ["invalida"]).searchOffer).toBeNull();
  expect(
    prioritizeSearchOffer(product, direct.selection, "arc-hub").searchOffer,
  ).toBeNull();
});

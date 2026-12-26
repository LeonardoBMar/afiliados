import { expect, it, vi } from "vitest";
import { developmentCatalog } from "@/server/catalog/development-source";
import { readBuildPrices } from "./pricing";
import { verifyWorkbenchExit } from "./workbench-exit.server";

vi.mock("server-only", () => ({}));
const runtime = vi.hoisted(() => ({ isDevelopment: true }));
vi.mock("@/lib/env/server", () => runtime);

async function displayed(modelId: string, quantity: number, offerId: string) {
  const item = { modelId, quantity, offerId, kind: "component", mode: "buy" };
  const prices = await readBuildPrices(
    developmentCatalog({ journey: "build" }),
    {
      formatVersion: 1,
      editRevision: 1,
      items: [item],
    },
  );
  const row = prices.status === "available" ? prices.items[0] : undefined;
  if (row?.status !== "priced" || !row.offer) throw new Error("Oferta ausente");
  return { modelId, quantity, offerId, selection: row.offer.selection };
}

it("reconfere a quantidade anunciada na Bancada sem revelar o destino", async () => {
  const choice = await displayed("memory", 2, "oferta-memory");
  expect(await verifyWorkbenchExit(choice)).toEqual({
    ...choice,
    status: "confirmed",
    affiliate: false,
  });
  expect(await verifyWorkbenchExit({ ...choice, quantity: 1 })).toEqual({
    status: "unavailable",
  });
});

it("exige nova escolha se a seleção exibida divergir da referência", async () => {
  const choice = await displayed("quartz-g8", 1, "quartz-g8-orbital");
  expect(
    await verifyWorkbenchExit({ ...choice, selection: "x".repeat(43) }),
  ).toMatchObject({
    status: "changed",
    reason: "conditions",
    offer: { id: choice.offerId, pixCents: 169990 },
  });
  for (const invalid of [
    { quantity: 0 },
    { quantity: 1.5 },
    { scenario: "outra" },
    { selection: "" },
    { url: "https://example.com" },
  ])
    expect(await verifyWorkbenchExit({ ...choice, ...invalid })).toEqual({
      status: "invalid-input",
    });
});

it.each([
  ["troca-vendedor", "seller"],
  ["troca-preco", "price-increased"],
  ["troca-afiliacao", "affiliate"],
  ["troca-variante", "variant"],
  ["troca-destino", "destination"],
])("interrompe a saída para %s", async (scenario, reason) => {
  const choice = await displayed("quartz-g8", 1, "quartz-g8-orbital");
  const result = await verifyWorkbenchExit({ ...choice, scenario });
  expect(result).toMatchObject({
    status: "changed",
    reason,
    offer: { id: choice.offerId },
  });
  if (result.status === "changed")
    expect(result.offer).not.toHaveProperty("url");
});

it("bloqueia estoque esgotado, expiração e falha sem invalidar uma nova consulta", async () => {
  const choice = await displayed("quartz-g8", 1, "quartz-g8-orbital");
  for (const scenario of ["vencida", "troca-estoque", "sem-estoque"])
    expect(await verifyWorkbenchExit({ ...choice, scenario })).toEqual({
      status: "unavailable",
    });
  expect(await verifyWorkbenchExit({ ...choice, scenario: "falha" })).toEqual({
    status: "failure",
  });
  expect(await verifyWorkbenchExit(choice)).toEqual({
    ...choice,
    status: "confirmed",
    affiliate: true,
  });
});

it("reconfere também a alternativa de venda direta do marketplace", async () => {
  const choice = await displayed("quartz-g8", 1, "quartz-g8-orbital-direct");
  expect(await verifyWorkbenchExit(choice)).toEqual({
    ...choice,
    status: "confirmed",
    affiliate: true,
  });
  expect(
    await verifyWorkbenchExit({ ...choice, scenario: "troca-preco" }),
  ).toMatchObject({ status: "changed", reason: "price-increased" });
});

it("recusa o PC montado mesmo quando o catálogo tem preço", async () => {
  expect(
    await verifyWorkbenchExit({
      modelId: "atlas-g",
      offerId: "oferta-atlas-g",
      quantity: 1,
      selection: "x".repeat(43),
    }),
  ).toEqual({ status: "unavailable" });
});

it("mantém a simulação fora do produto público", async () => {
  const choice = await displayed("memory", 2, "oferta-memory");
  runtime.isDevelopment = false;
  try {
    expect(await verifyWorkbenchExit(choice)).toEqual({
      status: "unavailable",
    });
  } finally {
    runtime.isDevelopment = true;
  }
});
it("não aceita revisão de hardware diferente da apresentada na Bancada", async () => {
  const choice = await displayed("quartz-g8", 1, "quartz-g8-orbital");
  expect(
    await verifyWorkbenchExit({ ...choice, scenario: "atual-variante" }),
  ).toMatchObject({ status: "changed", reason: "variant" });
});

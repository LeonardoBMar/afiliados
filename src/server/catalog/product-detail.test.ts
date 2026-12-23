import "server-only";
import { expect, it, vi } from "vitest";
import { createProductDetailQuery } from "@/features/catalog/product-detail";
import { createOfferCheck } from "@/features/search/offers";
import { developmentCatalog } from "./development-source";
import type { DetailScenario } from "@/mocks/product-detail";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env/server", () => ({ isDevelopment: true }));

const detail = createProductDetailQuery(
  developmentCatalog({ journey: "detail" }),
);

it.each(["gpu-4060", "quartz-g8", "storage", "atlas-g"])(
  "mantém no detalhe de %s as ofertas unitárias da Busca no mesmo instante",
  async (modelId) => {
    const check = createOfferCheck(developmentCatalog({ journey: "search" }));
    const result = await detail({ modelId });
    const search = await check({ modelId });
    expect(search.status).toBe("available");
    if (result.status !== "available") throw new Error("Produto indisponível");
    expect(result.offers).toEqual(search.offers);
    expect(JSON.stringify(result)).not.toMatch(
      /https?:|"(profiles|terms|sellers|sellerId|url|configurations|destinationBlocked)"/,
    );
  },
);

it("fornece a ficha do SSD escolhido e as duas capacidades sem alterar a Busca", async () => {
  const result = await detail({
    modelId: "storage-2",
    originModelId: "storage",
  });
  expect(result).toMatchObject({
    status: "available",
    variants: [{ capacityGb: 1000 }, { capacityGb: 2000 }],
    images: ["frente", "detalhe"].map((view) => ({
      modelId: "storage-2",
      source: "KuroTech BR",
      src: `/imagens/produtos/ssd-2tb-${view}.webp`,
    })),
    model: { capacityGb: 2000 },
    offerGroups: [{ best: { offer: { id: "nova-2" } }, others: [] }],
    offers: [{ offer: { id: "nova-2" } }],
  });
  expect(
    await detail({ modelId: "storage-2", originModelId: "gpu-4060" }),
  ).toEqual({ status: "not-found" });
  expect(await detail({ modelId: "inexistente" })).toEqual({
    status: "not-found",
  });
  const check = createOfferCheck(developmentCatalog({ journey: "search" }));
  expect((await check({ modelId: "storage-2" })).offers).toEqual([]);
});

it("mantém o kit sem oferta como variante publicada", async () => {
  expect(await detail({ modelId: "flux-d32" })).toMatchObject({
    status: "no-price",
    model: { unitsPerKit: 2 },
    variants: [{ id: "flux-d16" }, { id: "flux-d32", unitsPerKit: 2 }],
  });
});

it("isola ausência de imagem, estoque, vencimento, vendedores e falha", async () => {
  const input = { modelId: "quartz-g8" };
  function read(scenario: DetailScenario) {
    return createProductDetailQuery(
      developmentCatalog({ journey: "detail", scenario }),
    )(input);
  }
  expect(await read("failure")).toEqual({ status: "unavailable" });
  expect(await read("missing-image")).toMatchObject({
    status: "available",
    images: [],
  });
  expect(await read("expired")).toMatchObject({
    status: "no-price",
    offers: [],
  });
  expect(await read("out-of-stock")).toMatchObject({
    status: "no-price",
    offers: [],
  });
  const extra = await read("marketplace");
  expect(extra).toMatchObject({
    offerGroups: [
      {
        best: { offer: { seller: "Parceiro Orbital" } },
        others: [{ offer: { seller: "Orbital Hardware" } }],
      },
      { best: { offer: { seller: "Pulso Digital" } }, others: [] },
    ],
    offers: [
      { offer: { seller: "Parceiro Orbital" } },
      { offer: { seller: "Orbital Hardware" } },
      { offer: { seller: "Pulso Digital" } },
    ],
  });
  expect(await detail(input)).toMatchObject({
    offers: [
      { offer: { seller: "Parceiro Orbital" } },
      { offer: { seller: "Pulso Digital" } },
    ],
  });
});

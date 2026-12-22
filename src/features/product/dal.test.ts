import "server-only";
import { expect, it, vi } from "vitest";
import { offerReference } from "@/features/catalog/product-detail";
import { checkProductOffer, readProduct } from "./dal";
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

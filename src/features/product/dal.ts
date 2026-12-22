import "server-only";
import { cache } from "react";
import { z } from "zod";
import {
  createProductDetailQuery,
  detailModelId,
} from "@/features/catalog/product-detail";
import { createProductOfferCheck } from "@/features/catalog/product-offer-check";
import { developmentCatalog } from "@/server/catalog/development-source";
import type { ProductOfferResult } from "@/features/catalog/product-offer-check";

const scenarios = z.object({
  beneficios: z.literal("benefits"),
  falha: z.literal("failure"),
  "sem-estoque": z.literal("out-of-stock"),
  "sem-imagem": z.literal("missing-image"),
  vencida: z.literal("expired"),
  marketplace: z.literal("marketplace"),
});
const scenarioKey = scenarios.keyof().optional();
type ProductDetail = Awaited<
  ReturnType<ReturnType<typeof createProductDetailQuery>>
>;
export type PublishedProduct = Extract<ProductDetail, { model: unknown }>;

// Compartilha a leitura entre os metadados e a página apenas na requisição atual.
export const readProduct = cache(async function readProduct(
  modelId: string,
  scenario: unknown,
): Promise<ProductDetail> {
  const key = scenarioKey.safeParse(scenario);
  if (!key.success || !detailModelId.safeParse(modelId).success)
    return { status: "invalid-input" };
  return createProductDetailQuery(detailSource(key.data))({ modelId });
});

function detailSource(key: z.infer<typeof scenarioKey>) {
  return developmentCatalog({
    journey: "detail",
    scenario: key ? scenarios.shape[key].value : undefined,
  });
}
// A referência fica no servidor. A reconferência não reutiliza a leitura em cache da página.
export async function checkProductOffer(
  input: unknown,
  reference: unknown,
  scenario?: unknown,
): Promise<ProductOfferResult> {
  const key = scenarioKey.safeParse(scenario);
  if (!key.success) return { status: "invalid-input" };
  return createProductOfferCheck(detailSource(key.data))(input, reference);
}

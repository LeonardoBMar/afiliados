import "server-only";
import { cache } from "react";
import { z } from "zod";
import { createProductDetailQuery } from "@/features/catalog/product-detail";
import { developmentCatalog } from "@/server/catalog/development-source";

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
  if (!key.success || modelId !== modelId.trim() || /[\\/]/.test(modelId))
    return { status: "invalid-input" };
  const source = developmentCatalog({
    journey: "detail",
    scenario: key.data ? scenarios.shape[key.data].value : undefined,
  });
  return createProductDetailQuery(source)({ modelId });
});

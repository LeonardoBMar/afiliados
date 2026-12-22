import "server-only";
import { cache } from "react";
import { z } from "zod";
import {
  createProductDetailQuery,
  detailModelId,
  offerReference,
} from "@/features/catalog/product-detail";
import {
  createProductOfferCheck,
  productChoice,
} from "@/features/catalog/product-offer-check";
import { developmentCatalog } from "@/server/catalog/development-source";
import {
  exitResponse,
  productExitDestination,
  reviewedScenario,
} from "./exit-schema";
import type { ExitResponse } from "./exit-schema";
import type { ProductOfferResult } from "@/features/catalog/product-offer-check";

const scenarios = z.object({
  beneficios: z.literal("benefits"),
  falha: z.literal("failure"),
  "sem-estoque": z.literal("out-of-stock"),
  "sem-imagem": z.literal("missing-image"),
  vencida: z.literal("expired"),
  marketplace: z.literal("marketplace"),
});
const changes = z.enum([
  "preco",
  "vendedor",
  "destino",
  "afiliacao",
  "variante",
  "estoque",
]);
const scenarioKey = z
  .union([
    scenarios.keyof(),
    z.templateLiteral([z.enum(["troca-", "atual-"]), changes]),
  ])
  .optional();
const exitRequest = productChoice.extend({ scenario: scenarioKey });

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
    scenario: sourceScenario(key),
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

function sourceScenario(key: z.infer<typeof scenarioKey>) {
  if (!key) return;
  const base = scenarios.keyof().safeParse(key);
  if (base.success) return scenarios.shape[base.data].value;
  if (key.startsWith("atual-")) return changes.parse(key.slice(6));
}

// Apenas a simulação determinística consegue reconstruir a apresentação original
// por cenário. A integração real precisará da observação persistida no servidor.
export async function verifyProductExit(input: unknown): Promise<ExitResponse> {
  const parsed = exitRequest.safeParse(input);
  if (!parsed.success) return { status: "invalid-input" };
  const { modelId, offerId, scenario } = parsed.data;
  const product = await readProduct(modelId, scenario);
  if (product.status === "unavailable" || product.status === "invalid-response")
    return { status: "failure" };
  if (product.status !== "available") return { status: "unavailable" };
  const row = product.offers.find((item) => item.offer.id === offerId);
  if (!row) return { status: "unavailable" };
  const result = await checkProductOffer(
    { modelId, offerId },
    offerReference(product, row),
    reviewedScenario(scenario),
  );
  if (result.status === "confirmed")
    return exitResponse.parse({
      status: result.status,
      modelId,
      offerId,
      affiliate: result.offer.affiliate,
      destination: productExitDestination,
    });
  if (result.status === "changed")
    return exitResponse.parse({ status: result.status, reason: result.reason });
  return result;
}

import "server-only";
import { cache } from "react";
import { z } from "zod";
import {
  compareDesktopExit,
  desktopExitSnapshot,
} from "@/features/catalog/desktop-exit";
import {
  detailScenarioSchema,
  reviewedScenario,
  sourceScenario,
} from "@/features/catalog/detail-scenario";
import {
  detailModelIdSchema,
  productChoiceSchema,
} from "@/features/catalog/offer-exit";
import {
  createProductDetailQuery,
  detailSliceSchema,
  offerReference,
} from "@/features/catalog/product-detail";
import { createProductOfferCheck } from "@/features/catalog/product-offer-check";
import { productExitDestination } from "@/lib/open-demo";
import { developmentCatalog } from "@/server/catalog/development-source";
import { exitResponseSchema } from "./exit-schema";
import type { ExitResponse } from "./exit-schema";
import type { ProductOfferResult } from "@/features/catalog/product-offer-check";

const exitRequest = productChoiceSchema.extend({
  scenario: detailScenarioSchema,
  acceptedPartialAssembly: z.literal(true).optional(),
});

type ProductDetail = Awaited<
  ReturnType<ReturnType<typeof createProductDetailQuery>>
>;
export type PublishedProduct = Extract<ProductDetail, { model: unknown }>;

// Compartilha a leitura entre os metadados e a página apenas na requisição atual.
export const readProduct = cache(async function readProduct(
  modelId: string,
  scenario: unknown,
): Promise<ProductDetail> {
  const key = detailScenarioSchema.safeParse(scenario);
  if (!key.success || !detailModelIdSchema.safeParse(modelId).success)
    return { status: "invalid-input" };
  return createProductDetailQuery(detailSource(key.data))({ modelId });
});

function detailSource(key: z.infer<typeof detailScenarioSchema>) {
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
  const key = detailScenarioSchema.safeParse(scenario);
  if (!key.success) return { status: "invalid-input" };
  return createProductOfferCheck(detailSource(key.data))(input, reference);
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
  if (!product.desktop && parsed.data.acceptedPartialAssembly)
    return { status: "invalid-input" };
  const result = product.desktop
    ? await checkDesktopOffer(parsed.data)
    : await checkProductOffer(
        { modelId, offerId },
        offerReference(product, row),
        reviewedScenario(scenario),
      );
  return exitResponse(result, parsed.data);
}
function exitResponse(
  result: ProductOfferResult | Awaited<ReturnType<typeof checkDesktopOffer>>,
  { modelId, offerId }: z.infer<typeof exitRequest>,
): ExitResponse {
  if (result.status === "confirmed")
    return exitResponseSchema.parse({
      status: result.status,
      modelId,
      offerId,
      affiliate: "offer" in result ? result.offer.affiliate : result.affiliate,
      destination: productExitDestination,
    });
  if (result.status === "changed")
    return exitResponseSchema.parse({
      status: result.status,
      reason: result.reason,
    });
  return result;
}

async function checkDesktopOffer({
  modelId,
  offerId,
  scenario,
  acceptedPartialAssembly,
}: z.infer<typeof exitRequest>) {
  async function snapshot(key: z.infer<typeof detailScenarioSchema>) {
    const { load, clock } = detailSource(key);
    const data = detailSliceSchema.parse(
      await load({ kind: "detail", modelId }),
    );
    if (
      data.modelId !== modelId ||
      data.desktop?.revision.desktopId !== modelId
    )
      return;
    return desktopExitSnapshot(
      data,
      data.desktop,
      offerId,
      z.date().parse(clock()).getTime(),
    );
  }
  try {
    const previous = await snapshot(scenario);
    if (
      previous &&
      (previous.condition.assembly.status === "partial-assembly") !==
        Boolean(acceptedPartialAssembly)
    )
      return { status: "invalid-input" } as const;
    const current = await snapshot(
      detailScenarioSchema.parse(reviewedScenario(scenario)),
    );
    return compareDesktopExit(previous, current);
  } catch {
    return { status: "failure" } as const;
  }
}

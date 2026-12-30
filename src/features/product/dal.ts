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
import { desktopImportReferenceSchema } from "@/features/catalog/recommendation-reference";
import { offerSelectionSchema } from "@/features/catalog/schemas";
import { productExitDestination } from "@/lib/open-demo";
import { desktopImportSnapshot } from "@/server/catalog/desktop-import";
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
const offerOriginSchema = z.strictObject({
  modelId: detailModelIdSchema,
  selection: offerSelectionSchema,
});
export type PublishedProduct = Extract<ProductDetail, { model: unknown }> & {
  searchOffer?: string | null;
  offerOrigin?: z.infer<typeof offerOriginSchema>;
};

export function prioritizeSearchOffer(
  product: PublishedProduct,
  input: unknown,
  sourceModel: unknown = product.model.id,
): PublishedProduct {
  if (input === undefined || !("kind" in product.model) || product.desktop)
    return product;
  const offerOrigin = offerOriginSchema.safeParse({
    modelId: sourceModel,
    selection: input,
  }).data;
  if (!offerOrigin) return { ...product, searchOffer: null };
  const { modelId, selection } = offerOrigin;
  if (modelId !== product.model.id)
    return product.variants.some((item) => item.id === modelId)
      ? { ...product, offerOrigin }
      : { ...product, searchOffer: null };
  for (const group of product.offerGroups) {
    const rows = [group.best, ...group.others];
    const selected = rows.find((row) => row.selection === selection);
    if (!selected) continue;
    const others = rows.filter((row) => row.selection !== selection);
    const remaining = product.offerGroups.filter(
      (item) => item.best.offer.id !== group.best.offer.id,
    );
    return {
      ...product,
      searchOffer: selected.offer.id,
      offerOrigin,
      offerGroups: [{ best: selected, others }, ...remaining],
    };
  }
  return { ...product, offerOrigin, searchOffer: null };
}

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

const conversionSchema = z.strictObject({
  reference: desktopImportReferenceSchema.pick({ origin: true, offerId: true }),
  scenario: detailScenarioSchema,
});
export async function readDesktopConversion(
  reference: unknown,
  scenario: unknown,
): Promise<
  | {
      reference: z.infer<typeof conversionSchema>["reference"];
      desktop: NonNullable<ReturnType<typeof desktopImportSnapshot>>;
    }
  | undefined
> {
  const parsed = conversionSchema.safeParse({ reference, scenario }).data;
  if (!parsed) return;
  const { origin, offerId } = parsed.reference;
  const previous = await desktopQuote(origin.id, offerId, parsed.scenario);
  const current = await desktopQuote(
    origin.id,
    offerId,
    detailScenarioSchema.parse(reviewedScenario(parsed.scenario)),
  );
  if (
    !current ||
    compareDesktopExit(previous?.snapshot, current.snapshot).status !==
      "confirmed"
  )
    return;
  const result = desktopImportSnapshot(
    current.catalog,
    origin,
    current.now,
    offerId,
  );
  if (result?.priceCents !== undefined)
    return { reference: parsed.reference, desktop: result };
}
async function desktopQuote(
  modelId: string,
  offerId: string,
  key: z.infer<typeof detailScenarioSchema>,
) {
  const { load, clock } = detailSource(key);
  const data = detailSliceSchema.parse(await load({ kind: "detail", modelId }));
  if (data.modelId !== modelId || data.desktop?.revision.desktopId !== modelId)
    return;

  const now = z.date().parse(clock()).getTime();
  return {
    catalog: { ...data, desktops: [data.desktop] },
    now,
    snapshot: desktopExitSnapshot(data, data.desktop, offerId, now),
  };
}
async function checkDesktopOffer({
  modelId,
  offerId,
  scenario,
  acceptedPartialAssembly,
}: z.infer<typeof exitRequest>) {
  try {
    const previous = (await desktopQuote(modelId, offerId, scenario))?.snapshot;
    if (
      previous &&
      (previous.condition.assembly.status === "partial-assembly") !==
        Boolean(acceptedPartialAssembly)
    )
      return { status: "invalid-input" } as const;
    const current = await desktopQuote(
      modelId,
      offerId,
      detailScenarioSchema.parse(reviewedScenario(scenario)),
    );
    return compareDesktopExit(previous, current?.snapshot);
  } catch {
    return { status: "failure" } as const;
  }
}

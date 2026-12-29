import { z } from "zod";
import { offerChangeSchema, productChoiceSchema } from "./offer-exit";
import { checkUnitOffer, offerIdentity } from "./present-offer";
import {
  detailOfferSchema,
  detailSliceSchema,
  productVariant,
} from "./product-detail";
import { productDisplaySchema } from "./products";
import { displayOfferSchema, offerSelectionSchema } from "./schemas";
import type { CatalogSource } from "./read";

const referenceSchema = z.strictObject({
  model: productDisplaySchema,
  row: detailOfferSchema,
  identity: z.strictObject({
    id: productChoiceSchema.shape.offerId,
    store: offerSelectionSchema,
    seller: offerSelectionSchema,
    destination: offerSelectionSchema,
  }),
});
const requestSchema = z
  .strictObject({ input: productChoiceSchema, reference: referenceSchema })
  .refine(
    ({ input, reference }) =>
      input.modelId === reference.model.id &&
      input.offerId === reference.row.offer.id &&
      input.offerId === reference.identity.id,
  );
const response = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.enum(["invalid-input", "failure", "unavailable"]),
  }),
  z.strictObject({ status: z.literal("confirmed"), offer: displayOfferSchema }),
  z.strictObject({
    status: z.literal("changed"),
    offer: displayOfferSchema,
    reason: offerChangeSchema,
  }),
]);
type DisplayOffer = z.infer<typeof displayOfferSchema>;
export type ProductOfferResult = z.infer<typeof response>;

export function createProductOfferCheck(
  { load, clock }: CatalogSource,
  quantity = 1,
) {
  return async (
    input: unknown,
    reference: unknown,
  ): Promise<ProductOfferResult> => {
    const request = requestSchema.safeParse({ input, reference });
    if (!request.success) return response.parse({ status: "invalid-input" });
    const { modelId, offerId } = request.data.input;
    const { row, model: previous } = request.data.reference;
    try {
      const data = detailSliceSchema.parse(
        await load({ kind: "detail", modelId }),
      );
      if (data.modelId !== modelId)
        return response.parse({ status: "failure" });
      const model = data.models.find(
        (item) => item.id === modelId && item.status === "published",
      );
      const now = z.date().parse(clock()).getTime();
      const result = checkUnitOffer(data, model, now, {
        offerId,
        quantity,
        selection: row.selection,
      });
      if (!model || !result.chosen)
        return response.parse({ status: "unavailable" });
      const { offer } = result.chosen;
      if (!sameVariant(previous, model))
        return response.parse({ status: "changed", offer, reason: "variant" });
      if (result.status === "confirmed")
        return response.parse({ status: "confirmed", offer });
      return response.parse({
        status: "changed",
        offer,
        reason: changeReason(request.data.reference, offer, data),
      });
    } catch {
      return response.parse({ status: "failure" });
    }
  };
}

function changeReason(
  reference: z.infer<typeof referenceSchema>,
  current: DisplayOffer,
  data: z.infer<typeof detailSliceSchema>,
) {
  const source = data.offers.find((item) => item.id === current.id);
  if (!source) return "conditions";
  return offerChangeReason(reference, current, offerIdentity(source));
}

export function offerChangeReason(
  reference: {
    identity: ReturnType<typeof offerIdentity>;
    row: { offer: DisplayOffer };
  },
  current: DisplayOffer,
  identity: ReturnType<typeof offerIdentity>,
) {
  const previous = reference.row.offer;
  if (
    identity.store !== reference.identity.store ||
    previous.store !== current.store
  )
    return "store";
  if (identity.seller !== reference.identity.seller) return "seller";
  if (identity.destination !== reference.identity.destination)
    return "destination";
  return publicChange(previous, current);
}
function publicChange(previous: DisplayOffer, current: DisplayOffer) {
  if (
    previous.seller !== current.seller ||
    previous.directSale !== current.directSale
  )
    return "seller";
  if (previous.fulfilledBy !== current.fulfilledBy) return "delivery";
  if (previous.pixCents !== current.pixCents)
    return current.pixCents > previous.pixCents
      ? "price-increased"
      : "price-decreased";
  if (previous.affiliate !== current.affiliate) return "affiliate";
  return "conditions";
}

function factIdentity(
  fact?: { value: string | number; unit?: string } | { state: string },
) {
  if (!fact) return undefined;
  return "value" in fact
    ? { value: fact.value, unit: fact.unit }
    : { state: fact.state };
}

type Product = z.infer<typeof productDisplaySchema>;
export function sameVariant(before: Product, after: Product) {
  function identity(model: Product) {
    const variant = productVariant(model);
    return {
      ...variant,
      familyId: model.familyId,
      layout: "layout" in variant ? factIdentity(variant.layout) : undefined,
      technical: Object.entries(model.technical ?? {}).flatMap(([key, fact]) =>
        fact && key !== "layout" ? [[key, factIdentity(fact)]] : [],
      ),
    };
  }
  return JSON.stringify(identity(before)) === JSON.stringify(identity(after));
}

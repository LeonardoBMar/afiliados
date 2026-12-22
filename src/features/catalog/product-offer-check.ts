import { z } from "zod";
import { checkUnitOffer } from "./present-offer";
import {
  detailModelId,
  detailOffer,
  detailSlice,
  productVariant,
} from "./product-detail";
import { productDisplaySchema } from "./products";
import { displayOfferSchema, offerSchema } from "./schemas";
import type { CatalogSource } from "./read";

const choice = z.strictObject({
  modelId: detailModelId,
  offerId: z
    .string()
    .refine((value) => value === value.trim())
    .pipe(offerSchema.shape.id),
});
const referenceSchema = z.strictObject({
  model: productDisplaySchema,
  row: detailOffer,
});
const requestSchema = z
  .strictObject({ input: choice, reference: referenceSchema })
  .refine(
    ({ input, reference }) =>
      input.modelId === reference.model.id &&
      input.offerId === reference.row.offer.id,
  );
const response = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.enum(["invalid-input", "failure", "unavailable"]),
  }),
  z.strictObject({ status: z.literal("confirmed"), offer: displayOfferSchema }),
  z.strictObject({
    status: z.literal("changed"),
    offer: displayOfferSchema,
    reason: z.enum([
      "price-increased",
      "price-decreased",
      "seller",
      "store",
      "delivery",
      "affiliate",
      "conditions",
      "variant",
    ]),
  }),
]);
type DisplayOffer = z.infer<typeof displayOfferSchema>;
export type ProductOfferResult = z.infer<typeof response>;

export function createProductOfferCheck({ load, clock }: CatalogSource) {
  return async (
    input: unknown,
    reference: unknown,
  ): Promise<ProductOfferResult> => {
    const request = requestSchema.safeParse({ input, reference });
    if (!request.success) return response.parse({ status: "invalid-input" });
    const { modelId, offerId } = request.data.input;
    const { row, model: previous } = request.data.reference;
    try {
      const data = detailSlice.parse(await load({ kind: "detail", modelId }));
      if (data.modelId !== modelId)
        return response.parse({ status: "failure" });
      const model = data.models.find(
        (item) => item.id === modelId && item.status === "published",
      );
      const now = z.date().parse(clock()).getTime();
      const result = checkUnitOffer(data, model, now, {
        offerId,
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
        reason: changeReason(row.offer, offer),
      });
    } catch {
      return response.parse({ status: "failure" });
    }
  };
}

function changeReason(previous: DisplayOffer, current: DisplayOffer) {
  if (previous.store !== current.store) return "store";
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

type Product = z.infer<typeof productDisplaySchema>;
function sameVariant(before: Product, after: Product) {
  function identity(model: Product) {
    const variant = productVariant(model);
    return {
      ...variant,
      familyId: model.familyId,
      layout: "layout" in variant ? variant.layout?.value : undefined,
    };
  }
  return JSON.stringify(identity(before)) === JSON.stringify(identity(after));
}

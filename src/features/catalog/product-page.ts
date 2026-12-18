import { compareId, indexOffers } from "./availability";
import { offerSchema, type Catalog } from "./schemas";
import type { z } from "zod";
import type { pageRequestSchema } from "./slices";

export const productOfferSchema = offerSchema.extend({
  reference: offerSchema
    .pick({
      modelId: true,
      storeId: true,
      sellerId: true,
      quantity: true,
      pixCents: true,
      checkedAt: true,
      conditional: true,
    })
    .optional(),
});

type ProductOffer = z.infer<typeof productOfferSchema>;
function referencePrice({
  reference,
  modelId,
  storeId,
  sellerId,
  quantity,
  pixCents,
  checkedAt,
}: ProductOffer) {
  return reference &&
    reference.modelId === modelId &&
    reference.storeId === storeId &&
    reference.sellerId === sellerId &&
    reference.quantity === quantity &&
    !reference.conditional &&
    reference.pixCents > pixCents &&
    Date.parse(reference.checkedAt) < Date.parse(checkedAt)
    ? reference.pixCents
    : undefined;
}

export function productPage<
  M extends { id: string; kind: "component" | "peripheral" },
>(
  catalog: { models: M[]; offers: ProductOffer[]; stores: Catalog["stores"] },
  now: number,
  view: z.infer<typeof pageRequestSchema>["view"],
) {
  const select = indexOffers(catalog, now);
  const products = catalog.models.flatMap((model) => {
    const offer = select(model.id, 1).offers[0];
    return offer
      ? [{ model, offer, referenceCents: referencePrice(offer) }]
      : [];
  });
  products.sort(
    (a, b) =>
      Number(!!b.referenceCents) - Number(!!a.referenceCents) ||
      Date.parse(b.offer.checkedAt) - Date.parse(a.offer.checkedAt) ||
      compareId(a.model.id, b.model.id),
  );
  return view === "highlights"
    ? (["component", "peripheral"] as const).flatMap((kind) =>
        products.filter((p) => p.model.kind === kind).slice(0, 2),
      )
    : products;
}

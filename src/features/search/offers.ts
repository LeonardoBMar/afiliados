import { z } from "zod";
import { presentUnitOffers } from "@/features/catalog/present-offer";
import {
  modelSchema,
  offerSchema,
  offerSelectionSchema,
} from "@/features/catalog/schemas";
import { inStores, searchSliceSchema } from "./queries";
import { commercialSchema, offerResponse } from "./result-schemas";
import type { CatalogSource } from "@/features/catalog/read";
const request = z
  .strictObject({
    modelId: modelSchema.shape.id,
    stores: commercialSchema.shape.stores,
    offerId: offerSchema.shape.id.optional(),
    selection: offerSelectionSchema.optional(),
  })
  .refine((row) => Boolean(row.offerId) === Boolean(row.selection));

export function createOfferCheck({ load, clock }: CatalogSource) {
  return async (input: unknown) => {
    const parsed = request.safeParse(input);
    if (!parsed.success)
      return offerResponse.parse({ status: "unavailable", offers: [] });
    const query = parsed.data;
    const { modelId, offerId, selection } = query;
    const catalog = searchSliceSchema.parse(
      await load({
        kind: "search",
        query: "",
        suggestions: false,
        preview: { item: modelId },
      }),
    );
    const model = catalog.models.find(
      (item) => item.id === modelId && item.status === "published",
    );
    const now = z.date().parse(clock()).getTime();
    const offers = model
      ? presentUnitOffers(inStores(catalog, query), model, now, offerId)
      : [];
    const chosen = offers.find((row) => row.offer.id === offerId);
    let status = "available";
    if ((offerId && !chosen) || !offers.length) status = "unavailable";
    else if (chosen)
      status = chosen.selection === selection ? "confirmed" : "changed";
    return offerResponse.parse({ status, offers });
  };
}

import { z } from "zod";
import { isDesktopModel } from "@/features/catalog/desktop-composition";
import { rankDesktopOffers } from "@/features/catalog/desktop-evaluation";
import {
  checkUnitOffer,
  presentRankedOffers,
} from "@/features/catalog/present-offer";
import {
  modelSchema,
  offerSchema,
  offerSelectionSchema,
} from "@/features/catalog/schemas";
import { searchDesktop } from "./desktop-search";
import { inStores, searchSliceSchema } from "./queries";
import { commercialSchema, offerResponseSchema } from "./result-schemas";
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
      return offerResponseSchema.parse({ status: "unavailable", offers: [] });
    const query = parsed.data;
    const { modelId } = query;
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
    if (isDesktopModel(model)) {
      const listing = searchDesktop(catalog, model.id, now);
      const selected =
        listing?.offers.filter(
          ({ offer }) =>
            !query.stores?.length || query.stores.includes(offer.storeId),
        ) ?? [];
      const offers = presentRankedOffers(
        catalog,
        model,
        now,
        rankDesktopOffers(selected),
      );
      return offerResponseSchema.parse({
        status: !query.offerId && offers.length ? "available" : "unavailable",
        offers,
      });
    }
    const { status, offers } = checkUnitOffer(
      inStores(catalog, query),
      model,
      now,
      query,
    );
    return offerResponseSchema.parse({ status, offers });
  };
}

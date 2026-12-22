import { createHash } from "node:crypto";
import { indexOffers, referencePrice } from "./availability";
import { verifiedBenefits } from "./benefits";
import type { Evidence } from "./benefits";
import type { Catalog, Model, Offer } from "./schemas";

export function presentOffer(
  model: Pick<Model, "id" | "name">,
  offer: Offer & { seller: string; directSale: boolean },
  store: string,
) {
  const { id, affiliate, pixCents, checkedAt } = offer;
  return {
    offer: {
      id,
      affiliate,
      pixCents,
      checkedAt,
      store,
      seller: offer.seller,
      directSale: offer.directSale,
      fulfilledBy: offer.fulfilledBy,
    },
    selection: createHash("sha256")
      .update(
        JSON.stringify([
          model.id,
          model.name,
          id,
          offer.storeId,
          offer.sellerId,
          offer.seller,
          offer.directSale,
          offer.fulfilledBy,
          store,
          offer.quantity,
          pixCents,
          affiliate,
          offer.url,
        ]),
      )
      .digest("base64url"),
  };
}

type OfferCatalog = Pick<Catalog, "stores" | "offers"> & {
  evidence?: Evidence[];
};
type OfferModel = Pick<Model, "id" | "name">;
export type RankedOffers = ReturnType<ReturnType<typeof indexOffers>>;

export function presentUnitOffers(
  catalog: OfferCatalog,
  model: OfferModel,
  now: number,
  offerId?: string,
) {
  const ranked = indexOffers(catalog, now)(model.id, 1, offerId);
  return presentRankedOffers(catalog, model, now, ranked);
}
export function presentRankedOffers(
  catalog: OfferCatalog,
  model: OfferModel,
  now: number,
  ranked: RankedOffers,
) {
  const stores = new Map(catalog.stores.map((store) => [store.id, store.name]));
  return ranked.offers.flatMap((offer) => {
    const store = stores.get(offer.storeId);
    if (!store) return [];
    return [
      {
        ...presentOffer(model, offer, store),
        ...verifiedBenefits(catalog.evidence, offer, now),
        referenceCents: referencePrice(offer),
      },
    ];
  });
}

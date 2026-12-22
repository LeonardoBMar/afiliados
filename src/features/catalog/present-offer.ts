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

export function presentUnitOffers(
  catalog: Pick<Catalog, "stores" | "offers"> & { evidence?: Evidence[] },
  model: Pick<Model, "id" | "name">,
  now: number,
  offerId?: string,
) {
  const ranked = indexOffers(catalog, now)(model.id, 1, offerId);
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

import { createHash } from "node:crypto";
import { indexOffers, referencePrice } from "./availability";
import { verifiedBenefits } from "./benefits";
import type { Evidence } from "./benefits";
import type { Catalog, Model, Offer } from "./schemas";

function fingerprint(value: string) {
  return createHash("sha256").update(value).digest("base64url");
}
export function sellerFacetKey({
  storeId,
  sellerId,
}: Pick<Offer, "storeId" | "sellerId">) {
  return fingerprint(JSON.stringify([storeId, sellerId]));
}
export function offerIdentity(offer: Offer) {
  return {
    id: offer.id,
    store: fingerprint(offer.storeId),
    seller: fingerprint(offer.sellerId),
    destination: fingerprint(offer.url),
  };
}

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
  choice: string | { offerId?: string; quantity?: number } = {},
) {
  const { offerId, quantity = 1 } =
    typeof choice === "string" ? { offerId: choice } : choice;
  const ranked = indexOffers(catalog, now)(model.id, quantity, offerId);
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

export function checkUnitOffer(
  catalog: OfferCatalog,
  model: OfferModel | undefined,
  now: number,
  choice: { offerId?: string; selection?: string; quantity?: number },
) {
  const { offerId, selection } = choice;
  const offers = model ? presentUnitOffers(catalog, model, now, choice) : [];
  const chosen = offers.find((row) => row.offer.id === offerId);
  if (!offers.length || (offerId && !chosen))
    return { status: "unavailable", offers } as const;
  if (!chosen) return { status: "available", offers } as const;
  const status =
    chosen.selection === selection
      ? ("confirmed" as const)
      : ("changed" as const);
  return { status, offers, chosen };
}

import { createHash } from "node:crypto";
import type { Model, Offer } from "./schemas";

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

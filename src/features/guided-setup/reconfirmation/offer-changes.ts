import type { Catalog, Offer } from "../../catalog/schemas";
import { sellerDirectory } from "../../catalog/sellers";
import {
  isOfferDestinationValid,
  isOfferExpired,
  isOfferValid,
  type AvailableTower,
} from "../../catalog/availability";
import type { GuidedReconfirmationChange } from "./reconfirmation-schemas";
type PresentedOffer = AvailableTower["items"][number]["offers"][number] & {
  sellerId: string;
  fulfilledBy: Offer["fulfilledBy"];
  quantity: number;
  url: string;
};

function changesForOffer(
  before: PresentedOffer,
  partId: string,
  index: OfferIndex,
  now: number,
): GuidedReconfirmationChange[] {
  const current = index.offers.get(before.id);
  if (
    !current ||
    current.modelId !== partId ||
    current.quantity !== before.quantity
  )
    return [{ partId, reason: "offer" }];

  const status = index.seller(current)?.status;
  const checks = [
    ["expired", isOfferExpired(current, now)],
    ["out-of-stock", !current.inStock],
    [
      "seller-suspended",
      Boolean(current.sellerSuspended) || status === "suspended",
    ],
    ["destination", !isOfferDestinationValid(current)],
  ] as const;
  const unavailable = changedConditions(partId, checks);
  if (unavailable.length) return unavailable;
  if (status !== "approved" || !isOfferValid(current, now))
    return [{ partId, reason: "offer" }];

  return commercialChanges(before, current, partId, index);
}

function commercialChanges(
  before: PresentedOffer,
  current: Offer,
  partId: string,
  index: OfferIndex,
) {
  const checks = [
    ["price", before.pixCents !== current.pixCents],
    [
      "store",
      before.storeId !== current.storeId ||
        before.store !== index.stores.get(current.storeId),
    ],
    ["seller", before.sellerId !== current.sellerId],
    ["delivery", before.fulfilledBy !== current.fulfilledBy],
    ["affiliate", before.affiliate !== current.affiliate],
    ["destination", before.url !== current.url],
  ] as const;
  return changedConditions(partId, checks);
}

type OfferIndex = {
  offers: Map<string, Offer>;
  stores: Map<string, string>;
  seller: ReturnType<typeof sellerDirectory>;
};
export function collectOfferChanges(
  selected: { partId: string; offer: PresentedOffer }[],
  catalog: Catalog,
  now: number,
) {
  const index: OfferIndex = {
    offers: new Map(),
    stores: new Map(),
    seller: sellerDirectory(catalog.stores),
  };
  for (const offer of catalog.offers)
    if (!index.offers.has(offer.id)) index.offers.set(offer.id, offer);
  for (const store of catalog.stores)
    if (!index.stores.has(store.id)) index.stores.set(store.id, store.name);
  return selected.flatMap(({ partId, offer }) =>
    changesForOffer(offer, partId, index, now),
  );
}

function changedConditions(
  partId: string,
  checks: readonly (readonly [GuidedReconfirmationChange["reason"], boolean])[],
) {
  return checks
    .filter(([, changed]) => changed)
    .map(([reason]) => ({ partId, reason }));
}

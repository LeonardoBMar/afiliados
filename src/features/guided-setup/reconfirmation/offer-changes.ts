import {
  isApprovedOffer,
  isOfferDestinationValid,
  isOfferExpired,
} from "@/features/catalog/availability";
import { sellerDirectory } from "@/features/catalog/sellers";
import type { GuidedReconfirmationChange } from "./reconfirmation-schemas";
import type { AvailableTower } from "@/features/catalog/availability";
import type { Catalog, Offer } from "@/features/catalog/schemas";
type PresentedOffer = AvailableTower["items"][number]["offers"][number] & {
  sellerId: Offer["sellerId"];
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

  const seller = index.seller(current);
  const checks = [
    ["expired", isOfferExpired(current, now)],
    ["out-of-stock", !current.inStock],
    [
      "seller-suspended",
      Boolean(current.sellerSuspended) || seller?.status === "suspended",
    ],
    ["destination", !isOfferDestinationValid(current)],
  ] as const;
  const unavailable = changedConditions(partId, checks);
  if (unavailable.length) return unavailable;
  if (!isApprovedOffer(current, now, seller))
    return [{ partId, reason: "offer" }];

  return commercialChanges(before, current, partId, index);
}

function commercialChanges(
  before: PresentedOffer,
  current: Offer,
  partId: string,
  index: OfferIndex,
) {
  const seller = index.seller(current);
  const checks = [
    ["price", before.pixCents !== current.pixCents],
    [
      "store",
      before.storeId !== current.storeId ||
        before.store !== index.stores.get(current.storeId),
    ],
    [
      "seller",
      before.sellerId !== current.sellerId ||
        (before.storeId === current.storeId &&
          (before.seller !== seller?.name ||
            before.directSale !== (seller?.isPlatform === true))),
    ],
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
  candidate: AvailableTower | undefined,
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
  const retained =
    candidate &&
    new Set(candidate.items.flatMap((item) => item.offers.map((o) => o.id)));
  return selected.flatMap(({ partId, offer }) => {
    const changes = changesForOffer(offer, partId, index, now);
    if (changes.length === 0 && retained && !retained.has(offer.id))
      return [{ partId, reason: "offer" as const }];
    return changes;
  });
}

function changedConditions(
  partId: string,
  checks: readonly (readonly [GuidedReconfirmationChange["reason"], boolean])[],
) {
  return checks
    .filter(([, changed]) => changed)
    .map(([reason]) => ({ partId, reason }));
}

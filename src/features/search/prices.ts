import { referencePrice } from "@/features/catalog/availability";
import { verifiedBenefits } from "@/features/catalog/benefits";
import { presentOffer } from "@/features/catalog/present-offer";
import { desktopCandidates } from "./desktop-search";
import type { desktopSearchSchema } from "./desktop-search";
import type { SearchCandidate } from "./facets";
import type { CommercialFilters, ResultItem } from "./result-schemas";
import type { indexOffers } from "@/features/catalog/availability";
import type { Evidence } from "@/features/catalog/benefits";
import type { ProductCatalog } from "@/features/catalog/products";
import type { Game, Offer } from "@/features/catalog/schemas";
import type { z } from "zod";
export function pricedCandidates(
  data: ProductCatalog &
    z.infer<typeof desktopSearchSchema> & { evidence?: Evidence[] },
  items: ResultItem[],
  select: ReturnType<typeof indexOffers>,
  {
    now,
    game,
    stores: selectedStores,
  }: { now: number; game?: Game; stores?: CommercialFilters["stores"] },
) {
  const stores = new Map(data.stores.map((store) => [store.id, store.name]));
  function priced(item: SearchCandidate, offer?: Offer): SearchCandidate {
    if (!offer) return { ...item, pixCents: undefined };
    return {
      ...item,
      ...verifiedBenefits(data.evidence, offer, now),
      pixCents: offer.pixCents,
      referenceCents: referencePrice(offer),
      store: stores.get(offer.storeId),
      offerId: offer.id,
    };
  }
  const candidates: SearchCandidate[] = items.flatMap((item) => {
    if (item.kind === "desktop")
      return desktopCandidates(data, item, now, game).map((row) =>
        priced(row.item, row.offer),
      );
    if (item.kind === "configuration") return [item];
    const { offers, bestByStore } = select(item.id, 1);
    const best = offers[0];
    const candidate = priced(item, best);
    if (best) candidate.otherStoreCount = bestByStore.size - 1;
    const store = candidate.store;
    if (
      best &&
      store &&
      (item.kind === "peripheral" || item.kind === "accessory")
    ) {
      candidate.seller = best.seller;
      if (selectedStores?.length)
        candidate.offerSelection = presentOffer(item, best, store).selection;
    }
    return [candidate];
  });
  const visible = candidates.filter(
    (item) =>
      item.kind !== "desktop" ||
      !selectedStores?.length ||
      (item.desktopStore && selectedStores.includes(item.desktopStore)),
  );
  const sellerLabels: Record<string, string> = {};
  for (const row of candidates) {
    const key = row.desktopFacets?.vendedor?.[0];
    const label = row.attributes?.vendedor;
    if (key && label) sellerLabels[key] = label;
  }
  return { visible, candidates, sellerLabels };
}

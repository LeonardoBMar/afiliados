import { compareOffers, isApprovedListing } from "./availability";
import { isDesktopModel } from "./desktop-composition";
import { indexDesktopOfferConditions } from "./desktop-offer-conditions";
import type { DesktopRevision } from "./desktop-composition";
import type {
  DesktopOfferCondition,
  ResolvedDesktopOfferCondition,
} from "./desktop-offer-conditions";
import type { RankedOffers } from "./present-offer";
import type { ProductCatalog } from "./products";

type DesktopSelectionInput = Pick<DesktopRevision, "desktopId" | "revision"> & {
  catalog: ProductCatalog;
  revisions: readonly DesktopRevision[];
  conditions: readonly DesktopOfferCondition[];
  now: number;
};

function offerConditionKey({
  offer,
  condition,
}: ResolvedDesktopOfferCondition) {
  const { assembly, operatingSystem, bundle } = condition;
  return JSON.stringify([
    offer.storeId,
    offer.sellerId,
    offer.fulfilledBy,
    condition.source !== undefined,
    condition.source && condition.warranty,
    assembly.status === "partial-assembly"
      ? {
          ...assembly,
          pendingInstallations: [...assembly.pendingInstallations].sort(),
        }
      : assembly,
    operatingSystem,
    bundle,
  ]);
}

function isPublishedRevision({
  catalog,
  desktopId,
  revision,
  revisions,
}: DesktopSelectionInput) {
  const desktop = catalog.models.find((model) => model.id === desktopId);
  if (!isDesktopModel(desktop) || desktop.status !== "published") return false;
  const published = revisions.filter(
    (entry) => entry.desktopId === desktopId && entry.status === "published",
  );
  return published.length === 1 && published[0]?.revision === revision;
}

function isCommercialListing(
  { offer, seller, condition }: ResolvedDesktopOfferCondition,
  now: number,
) {
  const { status } = condition.assembly;
  return (
    status !== "unconfirmed" &&
    status !== "separate-parts" &&
    isApprovedListing(offer, now, seller)
  );
}
export function desktopMarket(input: DesktopSelectionInput) {
  if (!isPublishedRevision(input)) return { offers: [], identified: false };
  const { catalog, desktopId, revision, revisions, conditions, now } = input;
  let identified = false;

  const resolve = indexDesktopOfferConditions(catalog, revisions, conditions);
  const best = new Map<string, ResolvedDesktopOfferCondition>();
  for (const condition of conditions) {
    if (condition.desktopId !== desktopId || condition.revision !== revision)
      continue;
    const resolved = resolve(condition.offerId);
    if (!resolved || !isCommercialListing(resolved, now)) continue;
    identified = true;
    if (!resolved.offer.inStock) continue;
    const key = offerConditionKey(resolved);
    const previous = best.get(key);
    if (!previous || compareOffers(resolved.offer, previous.offer) < 0)
      best.set(key, resolved);
  }
  return {
    identified,
    offers: [...best.values()].sort((a, b) => compareOffers(a.offer, b.offer)),
  };
}

export function selectDesktopOffers(input: DesktopSelectionInput) {
  const { offers } = desktopMarket(input);
  return {
    offers,
    desktopAvailable: offers.length > 0,
    eligibleOfferIds: offers.map(({ offer }) => offer.id),
    bestDesktopOfferPixCents: offers[0]?.packagePixCents,
  };
}
export function rankDesktopOffers(
  offers: ResolvedDesktopOfferCondition[],
): RankedOffers {
  const ranked: RankedOffers = { offers: [], bestByStore: new Map() };
  for (const { offer, seller } of offers) {
    const entry = {
      ...offer,
      seller: seller.name,
      directSale: seller.isPlatform === true,
    };
    ranked.offers.push(entry);
    if (!ranked.bestByStore.has(entry.storeId))
      ranked.bestByStore.set(entry.storeId, entry);
  }
  return ranked;
}

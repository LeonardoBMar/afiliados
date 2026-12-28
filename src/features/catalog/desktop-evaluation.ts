import { compareOffers, isApprovedOffer } from "./availability";
import { isDesktopModel } from "./desktop-composition";
import { indexDesktopOfferConditions } from "./desktop-offer-conditions";
import type { DesktopRevision } from "./desktop-composition";
import type {
  DesktopOfferCondition,
  ResolvedDesktopOfferCondition,
} from "./desktop-offer-conditions";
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

function eligibleDesktopOffers({
  catalog,
  desktopId,
  revision,
  revisions,
  conditions,
  now,
}: DesktopSelectionInput) {
  const resolve = indexDesktopOfferConditions(catalog, revisions, conditions);
  const best = new Map<string, ResolvedDesktopOfferCondition>();
  for (const condition of conditions) {
    if (condition.desktopId !== desktopId || condition.revision !== revision)
      continue;
    const resolved = resolve(condition.offerId);
    if (!resolved || !isApprovedOffer(resolved.offer, now, resolved.seller))
      continue;
    const { status } = resolved.condition.assembly;
    if (status === "unconfirmed" || status === "separate-parts") continue;
    const key = offerConditionKey(resolved);
    const previous = best.get(key);
    if (!previous || compareOffers(resolved.offer, previous.offer) < 0)
      best.set(key, resolved);
  }
  return [...best.values()].sort((a, b) => compareOffers(a.offer, b.offer));
}

export function selectDesktopOffers(input: DesktopSelectionInput) {
  const offers = isPublishedRevision(input) ? eligibleDesktopOffers(input) : [];
  return {
    offers,
    desktopAvailable: offers.length > 0,
    eligibleOfferIds: offers.map(({ offer }) => offer.id),
    bestDesktopOfferPixCents: offers[0]?.packagePixCents,
  };
}

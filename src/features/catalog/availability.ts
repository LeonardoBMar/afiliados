import { profileKey, type Catalog, type Offer, type Profile } from "./schemas";

const validityMs = 24 * 60 * 60 * 1000;
export function compareId(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function compareOffers(a: Offer, b: Offer) {
  return (
    a.pixCents - b.pixCents ||
    Date.parse(b.checkedAt) - Date.parse(a.checkedAt) ||
    compareId(a.id, b.id)
  );
}

export function isOfferValid(offer: Offer, now: number) {
  const age = now - Date.parse(offer.checkedAt);
  return (
    age >= 0 &&
    age < validityMs &&
    offer.active &&
    offer.inStock &&
    !offer.conditional
  );
}

export function availableTowers(
  catalog: Catalog,
  request: Profile,
  now: number,
) {
  const stores = new Map(catalog.stores.map((store) => [store.id, store.name]));
  const models = new Map(catalog.models.map((model) => [model.id, model]));
  const valid = catalog.offers
    .filter((offer) => isOfferValid(offer, now))
    .sort(compareOffers);

  const requestedKey = profileKey(request);
  const candidates = catalog.configurations.flatMap((tower) => {
    const profile = tower.profiles.find(
      (candidate) => profileKey(candidate) === requestedKey,
    );
    if (tower.status !== "published" || !profile) return [];
    const items = [];
    let totalCents = 0;
    for (const item of tower.items) {
      const model = models.get(item.modelId);
      const offers = valid
        .filter(
          (o) => o.modelId === item.modelId && o.quantity === item.quantity,
        )
        .map(({ id, storeId, pixCents, checkedAt, affiliate }) => ({
          id,
          storeId,
          store: stores.get(storeId),
          pixCents,
          checkedAt,
          affiliate,
        }));
      const best = offers[0];
      if (!best || !model) return [];
      totalCents += best.pixCents;
      if (!Number.isSafeInteger(totalCents))
        throw new RangeError("Total fora do intervalo seguro");
      items.push({ model, quantity: item.quantity, offers });
    }
    return [
      {
        id: tower.id,
        revision: tower.revision,
        name: tower.name,
        profile,
        items,
        totalCents,
      },
    ];
  });
  return candidates.sort(
    (a, b) =>
      a.profile.rank - b.profile.rank ||
      a.totalCents - b.totalCents ||
      compareId(a.id, b.id),
  );
}
export type AvailableTower = ReturnType<typeof availableTowers>[number];

export function overBudget(candidates: AvailableTower[], budgetCents: number) {
  const minimumCents = candidates.reduce(
    (min, tower) => Math.min(min, tower.totalCents),
    Number.MAX_SAFE_INTEGER,
  );
  return {
    status: "over-budget",
    minimumCents,
    missingCents: minimumCents - budgetCents,
  } as const;
}

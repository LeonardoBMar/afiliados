import { z } from "zod";
import { recommendationSchema } from "./schemas";
import {
  catalogSchema,
  guidedRequestSchema,
  profileKey,
  type Catalog,
  type GuidedRequest,
  type Offer,
} from "../catalog/schemas";

const validityMs = 24 * 60 * 60 * 1000;
function compareId(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function compareOffers(a: Offer, b: Offer) {
  return (
    a.pixCents - b.pixCents ||
    Date.parse(b.checkedAt) - Date.parse(a.checkedAt) ||
    compareId(a.id, b.id)
  );
}

function quote(catalog: Catalog, request: GuidedRequest, now: number) {
  const stores = new Map(catalog.stores.map((store) => [store.id, store.name]));
  const models = new Map(catalog.models.map((model) => [model.id, model]));
  const valid = catalog.offers
    .filter((offer) => {
      const age = now - Date.parse(offer.checkedAt);
      return (
        age >= 0 &&
        age < validityMs &&
        offer.active &&
        offer.inStock &&
        !offer.conditional
      );
    })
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
  if (!candidates.length) return { status: "unavailable" } as const;
  const selected = candidates
    .sort(
      (a, b) =>
        a.profile.rank - b.profile.rank ||
        a.totalCents - b.totalCents ||
        compareId(a.id, b.id),
    )
    .find((candidate) => candidate.totalCents <= request.budgetCents);
  if (!selected) {
    const minimumCents = candidates.reduce(
      (minimum, candidate) => Math.min(minimum, candidate.totalCents),
      Number.MAX_SAFE_INTEGER,
    );
    return {
      status: "over-budget",
      minimumCents,
      missingCents: minimumCents - request.budgetCents,
    } as const;
  }
  return { status: "recommended", configuration: selected } as const;
}

// A DAL futura fornece o mesmo contrato de leitura. A UI recebe só os dados públicos.
export function createRecommendationQuery(
  load: () => Promise<unknown>,
  clock: () => Date,
) {
  return async (input: unknown) => {
    const request = guidedRequestSchema.parse(input);
    const catalog = catalogSchema.parse(await load());
    return recommendationSchema.parse(
      quote(catalog, request, z.date().parse(clock()).getTime()),
    );
  };
}

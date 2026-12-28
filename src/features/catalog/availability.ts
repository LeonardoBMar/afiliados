import {
  averageFpsSchema,
  isSimulatedReference,
  offerDestinationSchema,
  profileKey,
} from "./schemas";
import { sellerDirectory } from "./sellers";
import type {
  AverageFps,
  Catalog,
  Configuration,
  Model,
  Offer,
  UsageProfile,
} from "./schemas";
import type { Seller } from "./sellers";

const validityMs = 24 * 60 * 60 * 1000;
export function compareId(a: string, b: string) {
  if (a < b) return -1;
  return a > b ? 1 : 0;
}

type PricedOffer = Pick<Offer, "pixCents" | "checkedAt" | "id">;
export class UnsafeTotalError extends RangeError {}
export function compareOffers(a: PricedOffer, b: PricedOffer) {
  return (
    a.pixCents - b.pixCents ||
    Date.parse(b.checkedAt) - Date.parse(a.checkedAt) ||
    compareId(a.id, b.id)
  );
}

export function isOfferExpired(offer: Offer, now: number) {
  const limit = Math.min(
    Date.parse(offer.checkedAt) + validityMs,
    offer.sourceExpiresAt ? Date.parse(offer.sourceExpiresAt) : Infinity,
    offer.promotionEndsAt ? Date.parse(offer.promotionEndsAt) : Infinity,
  );
  return now >= limit;
}

export function isOfferValid(offer: Offer, now: number) {
  return offer.inStock && isCurrentListing(offer, now);
}
function isCurrentListing(offer: Offer, now: number) {
  const age = now - Date.parse(offer.checkedAt);
  return (
    age >= 0 &&
    !isOfferExpired(offer, now) &&
    offer.active &&
    !offer.sellerSuspended &&
    !offer.conditional &&
    isOfferDestinationValid(offer)
  );
}

export function isOfferDestinationValid(offer: Offer) {
  return (
    !offer.destinationBlocked &&
    offerDestinationSchema.safeParse(offer.url).success
  );
}

const datedAverageSchema = averageFpsSchema.required({ date: true });
const benchmarkFields = ["game", "priority", "resolution", "preset"] as const;

type ReviewedPart = Pick<
  Catalog["models"][number],
  "status" | "id" | "unitsPerKit" | "hardwareRevision" | "included"
>;

export function reviewedConfigurations({
  models,
  configurations,
}: {
  models: (
    ReviewedPart | { id: string; kind: "peripheral" | "accessory" | "desktop" }
  )[];
  configurations: Configuration[];
}) {
  const parts = new Map(models.map((m) => [m.id, m]));
  return configurations.filter((tower) => isReviewed(tower, parts));
}

function isReviewed(
  tower: Configuration,
  parts: ReadonlyMap<string, ReviewedPart | { id: string }>,
) {
  return (
    tower.status === "published" &&
    tower.items.every(({ modelId }) => {
      const part = parts.get(modelId);
      return part && "included" in part && matchesReviewedPart(tower, part);
    })
  );
}

function matchesReviewedPart(tower: Configuration, model: ReviewedPart) {
  const expected = tower.conditions?.[model.id];
  const included = expected?.included ?? [];
  return (
    model.status === "published" &&
    model.unitsPerKit === expected?.unitsPerKit &&
    model.hardwareRevision === expected?.hardwareRevision &&
    model.included.length === included.length &&
    model.included.every((role) => included.includes(role))
  );
}

export function comparableBenchmark(
  tower: Configuration,
  profile: Configuration["profiles"][number] | undefined,
) {
  if (
    !profile ||
    tower.status !== "published" ||
    profile.purpose === "study-work"
  )
    return;
  const benchmark = datedAverageSchema.safeParse(profile.benchmark).data;
  if (
    !benchmark ||
    benchmark.configurationId !== tower.id ||
    benchmark.revision !== tower.revision ||
    !matchesGamingProfile(benchmark, profile)
  )
    return;

  return { ...benchmark, simulated: isSimulatedReference(benchmark) };
}

function matchesGamingProfile(
  benchmark: AverageFps,
  profile: Extract<Configuration["profiles"][number], { game: string }>,
) {
  return (
    benchmark.preset !== "unknown" &&
    benchmarkFields.every((field) => benchmark[field] === profile[field]) &&
    (profile.gameVersion === undefined ||
      benchmark.gameVersion === profile.gameVersion)
  );
}

const protocolFields = [
  ...benchmarkFields,
  "protocolId",
  "methodology",
  "gameVersion",
  "upscaling",
  "frameGeneration",
] as const;

export function shareBenchmarkProtocol(
  left: AverageFps | undefined,
  right: AverageFps | undefined,
) {
  if (
    !left ||
    !right ||
    isSimulatedReference(left) !== isSimulatedReference(right)
  )
    return false;
  return protocolFields.every((field) => {
    const value = left[field];
    return value !== undefined && value !== "unknown" && value === right[field];
  });
}

export function evaluateTowers(
  catalog: Catalog & { noProfileEvidence?: boolean },
  request: UsageProfile,
  now: number,
  previous?: Pick<Configuration, "id" | "revision"> & {
    choices: ReadonlyMap<string, string>;
  },
) {
  if (!catalog.configurations.length)
    return {
      status: "unavailable",
      reason: catalog.noProfileEvidence
        ? "no-profile-evidence"
        : "empty-catalog",
    } as const;

  const requestedKey = profileKey(request);
  const models = new Map(catalog.models.map((model) => [model.id, model]));
  const reviewed = catalog.configurations.flatMap((tower) => {
    const profile = tower.profiles.find(
      (candidate) => profileKey(candidate) === requestedKey,
    );
    return profile && isReviewed(tower, models) ? [{ tower, profile }] : [];
  });
  if (!reviewed.length)
    return { status: "unavailable", reason: "no-profile-evidence" } as const;

  const pricing = towerPricing(catalog, models, now);
  const candidates = reviewed.flatMap(({ tower, profile }) =>
    buildTowerCandidate(
      tower,
      profile,
      pricing,
      previous?.id === tower.id && previous.revision === tower.revision
        ? previous.choices
        : undefined,
    ),
  );
  if (!candidates.length)
    return { status: "unavailable", reason: "no-complete-offers" } as const;

  candidates.sort(
    (a, b) =>
      a.profile.rank - b.profile.rank ||
      a.totalCents - b.totalCents ||
      compareId(a.id, b.id),
  );
  return { status: "available", towers: candidates } as const;
}

export function isApprovedOffer(
  offer: Offer,
  now: number,
  seller: Seller | undefined,
): boolean {
  return offer.inStock && isApprovedListing(offer, now, seller);
}
export function isApprovedListing(
  offer: Offer,
  now: number,
  seller: Seller | undefined,
) {
  return seller?.status === "approved" && isCurrentListing(offer, now);
}

export function eligibleOffers<T extends Offer>(
  catalog: { stores: Catalog["stores"]; offers: T[] },
  now: number,
) {
  const seller = sellerDirectory(catalog.stores);
  return catalog.offers
    .flatMap((offer) => {
      const vendor = seller(offer);
      return vendor && isApprovedOffer(offer, now, vendor)
        ? [
            {
              ...offer,
              seller: vendor.name,
              directSale: vendor.isPlatform === true,
            },
          ]
        : [];
    })
    .sort(compareOffers);
}

export function indexOffers<T extends Offer>(
  catalog: { stores: Catalog["stores"]; offers: T[] },
  now: number,
) {
  const ranked = eligibleOffers(catalog, now);
  type Ranked = (typeof ranked)[number];
  type Selection = {
    offers: Ranked[];
    bestByStore: Map<Offer["storeId"], Ranked>;
  };
  const groups = new Map<string, Selection>();
  const seen = new Set<string>();
  const alternatives = new Map<string, Ranked>();
  function key(modelId: string, quantity: number) {
    return JSON.stringify([modelId, quantity]);
  }
  for (const offer of ranked) {
    const { modelId, quantity, storeId, sellerId, fulfilledBy } = offer;
    // O PIX já é incondicional. A entrega diferencia condições de compra.
    const item = key(modelId, quantity);
    const listing = JSON.stringify([item, storeId, sellerId, fulfilledBy]);
    if (seen.has(listing)) {
      alternatives.set(offer.id, offer);
      continue;
    }
    seen.add(listing);
    let group = groups.get(item);
    if (!group) {
      group = { offers: [], bestByStore: new Map() };
      groups.set(item, group);
    }
    group.offers.push(offer);
    if (!group.bestByStore.has(storeId)) group.bestByStore.set(storeId, offer);
  }
  return (
    modelId: string,
    quantity: number,
    selectedId?: string,
  ): Selection => {
    const group = groups.get(key(modelId, quantity));
    if (!group) return { offers: [], bestByStore: new Map() };
    // ADR 0005: manter a escolha ainda elegível somente na reconferência.
    const selected = selectedId && alternatives.get(selectedId);
    if (
      !selected ||
      selected.modelId !== modelId ||
      selected.quantity !== quantity
    )
      return group;
    return {
      ...group,
      offers: [...group.offers, selected].sort(compareOffers),
    };
  };
}

function towerPricing(
  catalog: Catalog,
  models: ReadonlyMap<string, Model>,
  now: number,
) {
  const stores = new Map(catalog.stores.map((store) => [store.id, store.name]));
  const select = indexOffers(catalog, now);

  // Chave local à consulta, sem expor o identificador privado do vendedor.
  const sellers = new Map(
    catalog.stores.map((store) => [
      store.id,
      new Map(
        store.sellers.map(({ id }, index) => [id, { sellerKey: index + 1 }]),
      ),
    ]),
  );
  return { stores, models, select, sellers };
}

function toTowerModel(model: Model): Model {
  const { id, name, role, included, specifications, unitsPerKit } = model;
  return { id, name, role, included, specifications, unitsPerKit };
}

function buildTowerCandidate(
  tower: Configuration,
  profile: Configuration["profiles"][number],
  { stores, models, select, sellers }: ReturnType<typeof towerPricing>,
  choices?: ReadonlyMap<string, string>,
) {
  const items = [];
  let totalCents = 0;
  for (const item of tower.items) {
    const model = models.get(item.modelId);
    if (!model) return [];
    const offers = select(
      item.modelId,
      item.quantity,
      choices?.get(item.modelId),
    ).offers.map((entry) => ({
      id: entry.id,
      seller: entry.seller,
      ...sellers.get(entry.storeId)?.get(entry.sellerId),
      directSale: entry.directSale,
      fulfilledBy: entry.fulfilledBy,
      storeId: entry.storeId,
      store: stores.get(entry.storeId),
      pixCents: entry.pixCents,
      checkedAt: entry.checkedAt,
      affiliate: entry.affiliate,
    }));
    const best = offers[0];
    if (!best) return [];
    totalCents += best.pixCents;
    if (!Number.isSafeInteger(totalCents))
      throw new UnsafeTotalError("Total fora do intervalo seguro");
    items.push({
      model: toTowerModel(model),
      quantity: item.quantity,
      offers,
    });
  }
  return [
    {
      id: tower.id,
      revision: tower.revision,
      name: tower.name,
      profile:
        profile.purpose === "study-work"
          ? profile
          : { ...profile, benchmark: comparableBenchmark(tower, profile) },
      items,
      totalCents,
    },
  ];
}

export type AvailableTower = Extract<
  ReturnType<typeof evaluateTowers>,
  { status: "available" }
>["towers"][number];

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
export function referencePrice({
  reference,
  modelId,
  storeId,
  sellerId,
  quantity,
  pixCents,
  checkedAt,
}: Offer) {
  return reference &&
    reference.modelId === modelId &&
    reference.storeId === storeId &&
    reference.sellerId === sellerId &&
    reference.quantity === quantity &&
    !reference.conditional &&
    reference.pixCents > pixCents &&
    Date.parse(reference.checkedAt) < Date.parse(checkedAt)
    ? reference.pixCents
    : undefined;
}

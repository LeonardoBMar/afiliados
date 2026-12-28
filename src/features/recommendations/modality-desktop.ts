import { z } from "zod";
import {
  comparableBenchmark,
  compareId,
} from "@/features/catalog/availability";
import {
  isDesktopModel,
  revisionKey,
  validateDesktopRevisions,
} from "@/features/catalog/desktop-composition";
import { discoverDesktop } from "@/features/catalog/desktop-discovery";
import { confirmedDesktopProfiles } from "@/features/catalog/desktop-facts";
import { validateDesktopOfferConditions } from "@/features/catalog/desktop-offer-conditions";
import { evaluateDesktopReadiness } from "@/features/catalog/desktop-readiness";
import {
  centsSchema,
  offerSchema,
  profileKey,
  usageProfileSchema,
} from "@/features/catalog/schemas";
import { hasUniqueValues } from "@/lib/unique-values";
import {
  classifyGuidedDesktopDelivery,
  indexDesktopRevisionEvidence,
  isGuidedOsValid,
  ModalitySourceError,
} from "./modality-coherence";
import {
  desktopModalityOutcomeSchema,
  desktopRecommendationCandidateSchema,
} from "./modality-schemas";
import type {
  DesktopAvailabilityResult,
  DesktopModalityOutcome,
  DesktopRecommendationCandidate,
} from "./modality-schemas";
import type {
  DesktopModel,
  DesktopRevision,
} from "@/features/catalog/desktop-composition";
import type {
  DesktopAssembly,
  DesktopOfferCondition,
  ResolvedDesktopOfferCondition,
} from "@/features/catalog/desktop-offer-conditions";
import type { DesktopRevisionEvidence } from "@/features/catalog/desktop-revision";
import type { ProductCatalog } from "@/features/catalog/products";
import type { Offer, UsageProfile } from "@/features/catalog/schemas";

export type { DesktopAvailabilityResult };

export type DesktopModalityEvaluationInput = {
  catalog: ProductCatalog;
  revisions: readonly DesktopRevision[];
  baselines: readonly DesktopRevision[];
  conditions: readonly DesktopOfferCondition[];
  evidence: readonly DesktopRevisionEvidence[];
  profile: UsageProfile;
  now: number;
};

type ReviewedDesktop = {
  desktop: DesktopModel;
  revision: DesktopRevision;
  profile: DesktopRevisionEvidence["profiles"][number];
};
type CandidateContext = {
  catalog: ProductCatalog;
  conditions: readonly DesktopOfferCondition[];
  storeNames: ReadonlyMap<Offer["storeId"], string>;
  now: number;
};

const deliveryOrder: Record<DesktopAssembly["status"], number> = {
  configured: 0,
  "without-os": 1,
  "partial-assembly": 2,
  "separate-parts": 3,
  unconfirmed: 4,
};

function compareOfferTieBreak(
  a: { checkedAt: string; id: string },
  b: { checkedAt: string; id: string },
) {
  return (
    Date.parse(b.checkedAt) - Date.parse(a.checkedAt) || compareId(a.id, b.id)
  );
}

function compareInBudgetOffers(
  a: DesktopRecommendationCandidate,
  b: DesktopRecommendationCandidate,
) {
  return (
    deliveryOrder[a.assembly.status] - deliveryOrder[b.assembly.status] ||
    Number(b.readyToUse) - Number(a.readyToUse) ||
    a.pixCents - b.pixCents ||
    compareOfferTieBreak(a.offer, b.offer)
  );
}

function compareEditorialDesktops(
  a: DesktopRecommendationCandidate,
  b: DesktopRecommendationCandidate,
) {
  return (
    a.profile.rank - b.profile.rank ||
    a.pixCents - b.pixCents ||
    compareId(a.id, b.id)
  );
}

function normalizeDesktopProfile(
  desktop: DesktopModel,
  revision: DesktopRevision,
  profile: DesktopRevisionEvidence["profiles"][number],
) {
  if (profile.purpose === "study-work") return profile;
  const target = {
    id: desktop.id,
    revision: revision.revision,
    name: desktop.name,
    status: "published" as const,
    items: [],
    profiles: [],
  };
  return { ...profile, benchmark: comparableBenchmark(target, profile) };
}

function guidedOffer(
  { offer, condition, seller, packagePixCents }: ResolvedDesktopOfferCondition,
  revision: DesktopRevision,
  ctx: CandidateContext,
) {
  if (
    !condition.source ||
    !isGuidedOsValid(condition.assembly, condition.operatingSystem)
  )
    return [];
  const readiness = evaluateDesktopReadiness(ctx.catalog, revision, condition);
  if (
    readiness.reasons.includes("memory-slot-conflict") ||
    readiness.reasons.includes("essential-components-unverified")
  )
    return [];
  const { id, storeId, fulfilledBy, checkedAt, affiliate } = offer;
  return [
    {
      offer: {
        id,
        storeId,
        store: ctx.storeNames.get(storeId),
        seller: seller.name,
        directSale: seller.isPlatform === true,
        fulfilledBy,
        pixCents: packagePixCents,
        checkedAt,
        affiliate,
      },
      pixCents: packagePixCents,
      assembly: condition.assembly,
      operatingSystem: condition.operatingSystem,
      bundle: condition.bundle,
      ...classifyGuidedDesktopDelivery(readiness),
    },
  ];
}

function buildDesktopVariants(
  reviewed: ReviewedDesktop,
  ctx: CandidateContext,
): DesktopRecommendationCandidate[] {
  const { desktop, revision, profile } = reviewed;
  const discovered = discoverDesktop({ ...ctx, revision });
  if (!discovered) return [];
  const offers = discovered.offers.flatMap((entry) =>
    guidedOffer(entry, revision, ctx),
  );
  const shared = {
    id: desktop.id,
    familyId: desktop.familyId,
    name: desktop.name,
    brand: desktop.brand,
    revision: revision.revision,
    compositionKind: revision.composition.kind,
    profile: normalizeDesktopProfile(desktop, revision, profile),
    storeCount: new Set(offers.map((item) => item.offer.storeId)).size,
    offerCount: offers.length,
  };
  return offers
    .map((entry) =>
      desktopRecommendationCandidateSchema.parse({ ...shared, ...entry }),
    )
    .sort((a, b) => a.pixCents - b.pixCents || compareInBudgetOffers(a, b));
}

function collectReviewedDesktops(
  desktopModels: readonly DesktopModel[],
  {
    revisions,
    evidenceByRevision,
    profile: requestedProfile,
  }: ReturnType<typeof parseDesktopModalityInput>,
  baselines: readonly DesktopRevision[],
): ReviewedDesktop[] {
  const requestedKey = profileKey(requestedProfile);
  const publishedRevisions = new Map(
    revisions
      .filter((item) => item.status === "published")
      .map((item) => [item.desktopId, item]),
  );
  const references = new Map(
    baselines.map((item) => [revisionKey(item), item]),
  );
  if (references.size !== baselines.length)
    throw new ModalitySourceError("Referência de revisão duplicada");
  const reviewed: ReviewedDesktop[] = [];
  for (const desktop of desktopModels) {
    const revision = publishedRevisions.get(desktop.id);
    if (!revision || desktop.status !== "published") continue;
    const key = revisionKey(revision);
    const evidence = evidenceByRevision.get(key);
    if (!evidence) continue;
    const profile = confirmedDesktopProfiles(
      { ...desktop, profiles: evidence.profiles },
      revision,
      references.get(key),
    ).find((candidate) => profileKey(candidate) === requestedKey);
    if (profile) reviewed.push({ desktop, revision, profile });
  }
  return reviewed;
}

function parseDesktopModalityInput(input: DesktopModalityEvaluationInput) {
  const profile = usageProfileSchema.parse(input.profile);
  const now = z.number().finite().parse(input.now);
  const parsedRevisions = validateDesktopRevisions(
    input.catalog,
    input.revisions,
  );
  if (!parsedRevisions.success) throw parsedRevisions.error;
  const parsedConditions = validateDesktopOfferConditions(
    input.catalog,
    parsedRevisions.data,
    input.conditions,
  );
  if (!parsedConditions.success) throw parsedConditions.error;
  const referenced = new Set(
    parsedConditions.data.map((entry) => entry.offerId),
  );
  for (const offer of input.catalog.offers)
    if (referenced.has(offer.id)) offerSchema.parse(offer);
  return {
    profile,
    now,
    revisions: parsedRevisions.data,
    conditions: parsedConditions.data,
    evidenceByRevision: indexDesktopRevisionEvidence(
      parsedRevisions.data,
      input.evidence,
    ),
  };
}

export function rankEligibleDesktopCandidates(
  input: DesktopModalityEvaluationInput,
): DesktopAvailabilityResult {
  const parsed = parseDesktopModalityInput(input);
  const { revisions, conditions, now } = parsed;
  const desktopModels = input.catalog.models.filter(isDesktopModel);
  if (desktopModels.length === 0 || revisions.length === 0)
    return { status: "unavailable", reason: "empty-catalog" };
  const reviewed = collectReviewedDesktops(
    desktopModels,
    parsed,
    input.baselines,
  );
  if (reviewed.length === 0)
    return { status: "unavailable", reason: "no-profile-evidence" };
  const ctx: CandidateContext = {
    catalog: input.catalog,
    conditions,
    storeNames: new Map(input.catalog.stores.map((s) => [s.id, s.name])),
    now,
  };
  const desktops: DesktopRecommendationCandidate[] = [];
  const offersByDesktop = new Map<string, DesktopRecommendationCandidate[]>();
  const offerIdsByDesktop = new Map<string, string[]>();
  for (const item of reviewed) {
    const variants = buildDesktopVariants(item, ctx);
    if (!variants[0]) continue;
    desktops.push(variants[0]);
    offersByDesktop.set(variants[0].id, variants);
    offerIdsByDesktop.set(
      item.desktop.id,
      variants.map((candidate) => candidate.offer.id),
    );
  }
  if (desktops.length === 0)
    return { status: "unavailable", reason: "no-complete-offers" };
  desktops.sort(compareEditorialDesktops);
  return { status: "available", desktops, offersByDesktop, offerIdsByDesktop };
}

type AvailableDesktops = Extract<
  DesktopAvailabilityResult,
  { status: "available" }
>;

function verifyOfferList(
  availability: AvailableDesktops,
  desktop: DesktopRecommendationCandidate,
) {
  const variants = availability.offersByDesktop.get(desktop.id);
  const expected = availability.offerIdsByDesktop.get(desktop.id);
  if (
    !variants ||
    !expected ||
    variants.length !== desktop.offerCount ||
    expected.length !== desktop.offerCount
  )
    throw new ModalitySourceError(
      "Ofertas elegíveis ausentes ou em excesso para o PC montado",
    );
  const remaining = new Set(expected);
  if (
    !remaining.has(desktop.offer.id) ||
    !variants.every((entry) => remaining.delete(entry.offer.id))
  )
    throw new ModalitySourceError(
      "Identidade das ofertas do PC montado divergente",
    );
  const stores = new Set(variants.map((entry) => entry.offer.storeId));
  if (
    stores.size !== desktop.storeCount ||
    variants.some(
      (item) =>
        item.id !== desktop.id ||
        item.revision !== desktop.revision ||
        item.offerCount !== desktop.offerCount ||
        item.storeCount !== desktop.storeCount ||
        item.offer.pixCents !== item.pixCents,
    )
  )
    throw new ModalitySourceError(
      "Oferta incompatível com o candidato montado",
    );
  return variants;
}

export function recommendDesktopFromAvailability(
  availability: DesktopAvailabilityResult,
  budgetCentsInput: number,
): DesktopModalityOutcome {
  const budgetCents = centsSchema.parse(budgetCentsInput);
  if (availability.status === "unavailable") return availability;
  const ids = availability.desktops.map((item) => item.id);
  if (
    !ids.length ||
    !hasUniqueValues(ids) ||
    availability.offersByDesktop.size !== ids.length ||
    availability.offerIdsByDesktop.size !== ids.length
  ) {
    throw new ModalitySourceError(
      "Candidatos ou ofertas elegíveis ausentes ou duplicados na disponibilidade",
      "invalid-response",
    );
  }

  const inBudgetWinners: DesktopRecommendationCandidate[] = [];
  let minimumCents = Number.MAX_SAFE_INTEGER;
  for (const desktop of availability.desktops) {
    const variants = verifyOfferList(availability, desktop);
    for (const option of variants)
      minimumCents = Math.min(minimumCents, option.pixCents);
    const bestInBudget = variants
      .filter((option) => option.pixCents <= budgetCents)
      .sort(compareInBudgetOffers)[0];
    if (bestInBudget) inBudgetWinners.push(bestInBudget);
  }
  inBudgetWinners.sort(compareEditorialDesktops);
  const selected = inBudgetWinners[0];
  return desktopModalityOutcomeSchema.parse(
    selected
      ? { status: "recommended", desktop: selected }
      : {
          status: "over-budget",
          minimumCents,
          missingCents: minimumCents - budgetCents,
        },
  );
}

export function evaluateDesktopModality(
  input: DesktopModalityEvaluationInput & { budgetCents: number },
): DesktopModalityOutcome {
  const budgetCents = centsSchema.parse(input.budgetCents);
  return recommendDesktopFromAvailability(
    rankEligibleDesktopCandidates(input),
    budgetCents,
  );
}

import { profileKey } from "@/features/catalog/schemas";
import { classifyCommercialCosts } from "./modality-coherence";
import {
  commercialAdditionalCostSchema,
  commercialComparisonDesktopContextSchema,
  commercialPriceComparisonSchema,
  commercialReviewSchema,
  commercialTotalSchema,
  modalityDecisionInputSchema,
  modalityDecisionSchema,
} from "./modality-schemas";

import type {
  CommercialPriceComparison,
  CommercialTotal,
  DesktopModalityOutcome,
  DesktopRecommendationCandidate,
  ModalityBudgetSummary,
  ModalityDecision,
  ModalityError,
  ModalityPreferredBlocker,
  ModalityPrimaryReason,
  ModalityRequest,
  PartsModalityOutcome,
  PurchaseModality,
} from "./modality-schemas";
type PartsConfiguration = Extract<
  PartsModalityOutcome,
  { status: "recommended" }
>["configuration"];

function matchingReview(
  input: unknown,
  desktop: DesktopRecommendationCandidate,
  parts: PartsConfiguration,
) {
  if (input === undefined || parts.totalCents >= desktop.pixCents) return;
  const result = commercialReviewSchema.safeParse(input);
  if (!result.success) return;
  const review = result.data;
  if (profileKey(review.profile) !== profileKey(desktop.profile)) return;
  const pc = review.desktop;
  if (
    pc.id !== desktop.id ||
    pc.revision !== desktop.revision ||
    pc.offerId !== desktop.offer.id ||
    pc.pixCents !== desktop.pixCents
  )
    return;
  if (matchesParts(review.parts, parts)) return review;
}

function matchesParts(
  tower: NonNullable<ModalityDecision["review"]>["parts"],
  parts: PartsConfiguration,
) {
  if (
    tower.id !== parts.id ||
    tower.revision !== parts.revision ||
    tower.totalCents !== parts.totalCents
  )
    return false;
  const ids = new Set(parts.items.map((item) => item.offers[0]?.id));
  return (
    tower.offerIds.length === parts.items.length &&
    tower.offerIds.every((id) => ids.has(id))
  );
}

function pickComparePrimary(
  desktop: DesktopRecommendationCandidate,
  parts: PartsConfiguration,
  input: unknown,
): {
  review?: ModalityDecision["review"];
  primaryModality: PurchaseModality;
  primaryReason: ModalityPrimaryReason;
  alternativeModality: PurchaseModality;
  availableModalities: PurchaseModality[];
} {
  if (
    desktop.assembly.status === "configured" &&
    desktop.readyToUse &&
    desktop.limitations.length === 0 &&
    desktop.readinessReasons.length === 0 &&
    !desktop.requiresInternalInstallation
  ) {
    const review = matchingReview(input, desktop, parts);
    if (review)
      return {
        primaryModality: "parts",
        primaryReason: "commercial-difference",
        alternativeModality: "desktop",
        availableModalities: ["parts", "desktop"],
        review,
      };
    return {
      primaryModality: "desktop",
      primaryReason: "desktop-practicality",
      alternativeModality: "parts",
      availableModalities: ["desktop", "parts"],
    };
  }
  const requiresInstallation =
    desktop.assembly.status === "partial-assembly" ||
    desktop.requiresInternalInstallation ||
    desktop.readinessReasons.includes("mandatory-internal-installation");
  return {
    primaryModality: "parts",
    primaryReason: requiresInstallation
      ? "desktop-requires-internal-installation"
      : "desktop-has-limitations",
    alternativeModality: "desktop",
    availableModalities: ["parts", "desktop"],
  };
}

function cheaperSide(
  desktopCents: number,
  partsCents: number,
): "desktop" | "parts" | "tie" {
  if (desktopCents < partsCents) return "desktop";
  if (partsCents < desktopCents) return "parts";
  return "tie";
}

function singleModalityBudgetSummary(
  cheapestModality: ModalityBudgetSummary["cheapestModality"],
  {
    minimumCents,
    missingCents,
  }: { minimumCents: number; missingCents: number },
): ModalityBudgetSummary {
  return { minimumCents, missingCents, cheapestModality };
}

function bothOverBudgetSummary(
  desktop: Extract<DesktopModalityOutcome, { status: "over-budget" }>,
  parts: Extract<PartsModalityOutcome, { status: "over-budget" }>,
): ModalityBudgetSummary {
  const cheapestModality = cheaperSide(
    desktop.minimumCents,
    parts.minimumCents,
  );
  const lowest = cheapestModality === "parts" ? parts : desktop;
  return singleModalityBudgetSummary(cheapestModality, lowest);
}

function mixedOverBudgetOutcome(
  overBudgetModality: PurchaseModality,
  over: { minimumCents: number; missingCents: number },
  unavailableModality: PurchaseModality,
) {
  return {
    status: "over-budget-and-unavailable" as const,
    overBudgetModality,
    unavailableModality,
    budgetSummary: singleModalityBudgetSummary(overBudgetModality, over),
  };
}

function modalityAnnotation(
  modality: PurchaseModality,
  outcome: DesktopModalityOutcome | PartsModalityOutcome,
) {
  if (outcome.status === "over-budget") return { overBudgetModality: modality };
  if (outcome.status === "unavailable")
    return { unavailableModality: modality };
  if (outcome.status === "error")
    return { partialFailure: { modality, reason: outcome.reason } };
  return {};
}

function toPreferredBlocker(
  modality: PurchaseModality,
  outcome: Exclude<
    DesktopModalityOutcome | PartsModalityOutcome,
    { status: "recommended" }
  >,
): ModalityPreferredBlocker {
  return { ...outcome, modality };
}

function resolvePartialErrorOutcome(
  failedModality: PurchaseModality,
  failed: ModalityError,
  otherModality: PurchaseModality,
  other: Exclude<
    DesktopModalityOutcome | PartsModalityOutcome,
    { status: "recommended" | "error" }
  >,
) {
  const partialFailure = { modality: failedModality, reason: failed.reason };
  if (other.status === "over-budget") {
    return {
      status: "partial-failure" as const,
      partialFailure,
      overBudgetModality: otherModality,
      budgetSummary: singleModalityBudgetSummary(otherModality, other),
    };
  }
  return {
    status: "partial-failure" as const,
    partialFailure,
    unavailableModality: otherModality,
  };
}

function resolveBudgetUnavailableOutcome(
  desktop: Exclude<DesktopModalityOutcome, { status: "recommended" | "error" }>,
  parts: Exclude<PartsModalityOutcome, { status: "recommended" | "error" }>,
) {
  if (desktop.status === "over-budget" && parts.status === "over-budget") {
    return {
      status: "both-over-budget" as const,
      budgetSummary: bothOverBudgetSummary(desktop, parts),
    };
  }
  if (desktop.status === "over-budget" && parts.status === "unavailable") {
    return mixedOverBudgetOutcome("desktop", desktop, "parts");
  }
  if (desktop.status === "unavailable" && parts.status === "over-budget") {
    return mixedOverBudgetOutcome("parts", parts, "desktop");
  }
  return { status: "both-unavailable" as const };
}

function resolveNonEligibleOutcome(
  desktop: Exclude<DesktopModalityOutcome, { status: "recommended" }>,
  parts: Exclude<PartsModalityOutcome, { status: "recommended" }>,
) {
  if (desktop.status === "error") {
    if (parts.status === "error") return { status: "error" as const };
    return resolvePartialErrorOutcome("desktop", desktop, "parts", parts);
  }
  if (parts.status === "error") {
    return resolvePartialErrorOutcome("parts", parts, "desktop", desktop);
  }
  return resolveBudgetUnavailableOutcome(desktop, parts);
}

type DecisionBase = {
  preference: ModalityRequest["preference"];
  budgetCents: number;
  requiresUserChoiceForAlternative: boolean;
  priceComparison: ModalityDecision["priceComparison"];
  modalities: {
    desktop: DesktopModalityOutcome;
    parts: PartsModalityOutcome;
  };
};

function decideExplicitPreference(
  preferred: PurchaseModality,
  base: DecisionBase,
): ModalityDecision {
  const { desktop, parts } = base.modalities;
  const other: PurchaseModality = preferred === "desktop" ? "parts" : "desktop";
  const preferredOutcome = preferred === "desktop" ? desktop : parts;
  const otherOutcome = other === "desktop" ? desktop : parts;
  if (preferredOutcome.status === "recommended") {
    const hasAlternative = otherOutcome.status === "recommended";
    return modalityDecisionSchema.parse({
      ...base,
      status: "preferred-eligible",
      primaryModality: preferred,
      primaryReason: "explicit-preference",
      ...(hasAlternative ? { alternativeModality: other } : {}),
      availableModalities: hasAlternative ? [preferred, other] : [preferred],
      ...modalityAnnotation(other, otherOutcome),
    });
  }
  const preferredBlocker = toPreferredBlocker(preferred, preferredOutcome);
  if (desktop.status === "recommended" || parts.status === "recommended") {
    return modalityDecisionSchema.parse({
      ...base,
      status: "preferred-blocked-alternative-available",
      alternativeModality: other,
      requiresUserChoiceForAlternative: true,
      availableModalities: [other],
      preferredBlocker,
      ...modalityAnnotation(preferred, preferredOutcome),
    });
  }
  return modalityDecisionSchema.parse({
    ...base,
    availableModalities: [],
    preferredBlocker,
    ...resolveNonEligibleOutcome(desktop, parts),
  });
}

function decideCompareCore(
  base: DecisionBase,
  review: unknown,
): ModalityDecision {
  const { desktop, parts } = base.modalities;
  if (desktop.status === "recommended" && parts.status === "recommended") {
    return modalityDecisionSchema.parse({
      ...base,
      status: "both-eligible",
      ...pickComparePrimary(desktop.desktop, parts.configuration, review),
    });
  }
  if (desktop.status === "recommended" || parts.status === "recommended") {
    const primaryModality: PurchaseModality =
      desktop.status === "recommended" ? "desktop" : "parts";
    const otherModality: PurchaseModality =
      primaryModality === "desktop" ? "parts" : "desktop";
    const otherOutcome = otherModality === "desktop" ? desktop : parts;
    return modalityDecisionSchema.parse({
      ...base,
      status: "single-eligible",
      primaryModality,
      primaryReason: "only-eligible-modality",
      availableModalities: [primaryModality],
      ...modalityAnnotation(otherModality, otherOutcome),
    });
  }
  return modalityDecisionSchema.parse({
    ...base,
    availableModalities: [],
    ...resolveNonEligibleOutcome(desktop, parts),
  });
}

export function compareCommercialTotals(
  desktopTotalInput: unknown,
  partsTotalInput: unknown,
  desktopContextInput?: unknown,
): CommercialPriceComparison {
  const desktopTotal = commercialTotalSchema.parse(desktopTotalInput);
  const partsTotal = commercialTotalSchema.parse(partsTotalInput);
  const desktopContext = commercialComparisonDesktopContextSchema
    .optional()
    .parse(desktopContextInput);
  if (desktopTotal.kind === "subtotal" || partsTotal.kind === "subtotal") {
    return { comparable: false, reason: "subtotal-incomplete" };
  }
  if (desktopTotal.kind !== "complete" || partsTotal.kind !== "complete") {
    return { comparable: false, reason: "missing-total" };
  }
  return commercialPriceComparisonSchema.parse({
    comparable: true,
    desktopCents: desktopTotal.totalCents,
    partsCents: partsTotal.totalCents,
    differenceCents: Math.abs(desktopTotal.totalCents - partsTotal.totalCents),
    cheaperModality: cheaperSide(
      desktopTotal.totalCents,
      partsTotal.totalCents,
    ),
    ...classifyCommercialCosts(
      commercialAdditionalCostSchema.options,
      desktopContext,
    ),
    promisesFinalSavings: false,
    impliesHardwareEquivalence: false,
    impliesPerformanceEquivalence: false,
  });
}

function outcomeTotal(
  outcome: DesktopModalityOutcome | PartsModalityOutcome,
): CommercialTotal {
  if (outcome.status === "recommended") {
    const totalCents =
      "desktop" in outcome
        ? outcome.desktop.pixCents
        : outcome.configuration.totalCents;
    return { kind: "complete", totalCents };
  }
  if (outcome.status === "over-budget") {
    return { kind: "complete", totalCents: outcome.minimumCents };
  }
  return { kind: "unknown" };
}

export function decidePurchaseModality(input: unknown): ModalityDecision {
  const { request, desktop, parts, review } =
    modalityDecisionInputSchema.parse(input);
  const desktopContext =
    desktop.status === "recommended"
      ? {
          assembly: desktop.desktop.assembly,
          operatingSystem: desktop.desktop.operatingSystem,
          bundle: desktop.desktop.bundle,
        }
      : undefined;
  const base: DecisionBase = {
    preference: request.preference,
    budgetCents: request.budgetCents,
    requiresUserChoiceForAlternative: false,
    priceComparison: compareCommercialTotals(
      outcomeTotal(desktop),
      outcomeTotal(parts),
      desktopContext,
    ),
    modalities: { desktop, parts },
  };
  return request.preference !== "compare"
    ? decideExplicitPreference(request.preference, base)
    : decideCompareCore(base, review);
}

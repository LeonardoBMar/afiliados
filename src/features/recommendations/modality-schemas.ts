import { z } from "zod";
import { desktopCompositionSchema } from "@/features/catalog/desktop-composition";
import {
  desktopAssemblySchema,
  desktopBundleContentsSchema,
  desktopOperatingSystemSchema,
} from "@/features/catalog/desktop-offer-conditions";
import { desktopReadinessReasonSchema } from "@/features/catalog/desktop-readiness";
import { referenceSchema } from "@/features/catalog/references";
import {
  catalogItemSchema,
  centsSchema,
  guidedRequestSchema,
  modelSchema,
  overBudgetSchema,
  profileKey,
  unavailableSchema,
  usageEvidenceSchema,
  usageProfileSchema,
} from "@/features/catalog/schemas";
import { hasUniqueValues } from "@/lib/unique-values";
import {
  commercialAdditionalCostSchema,
  computeVerifiedPartsTotal,
  desktopLimitationSchema,
  isGuidedDesktopDeliveryCoherent,
  modalityFailureReasonSchema,
} from "./modality-coherence";
import { publicOfferSchema, recommendationSchema } from "./schemas";
import type { UsageProfile } from "@/features/catalog/schemas";

export {
  commercialAdditionalCostSchema,
  desktopLimitationSchema,
  modalityFailureReasonSchema,
};
const text = modelSchema.shape.id;
const positive = catalogItemSchema.shape.quantity;

export const purchaseModalitySchema = z.enum(["desktop", "parts"]);
export const purchasePreferenceSchema = z.enum(["compare", "desktop", "parts"]);

const [gamingRequest, studyRequest] = guidedRequestSchema.options;
const preference = purchasePreferenceSchema.default("compare");
export const modalityRequestSchema = z.discriminatedUnion("purpose", [
  gamingRequest.extend({ preference }),
  studyRequest.extend({ preference }),
]);

export const commercialReviewSchema = referenceSchema.extend({
  rationale: text,
  profile: usageProfileSchema,
  desktop: z.strictObject({
    id: text,
    revision: positive,
    offerId: text,
    pixCents: centsSchema,
  }),
  parts: z.strictObject({
    id: text,
    revision: positive,
    totalCents: centsSchema,
    offerIds: z.array(text).min(1).refine(hasUniqueValues),
  }),
});

export const modalityErrorSchema = z.strictObject({
  status: z.literal("error"),
  reason: modalityFailureReasonSchema,
});

export const desktopRecommendationCandidateSchema = z
  .strictObject({
    id: text,
    familyId: text,
    name: modelSchema.shape.name,
    brand: modelSchema.shape.name.optional(),
    revision: positive,
    compositionKind: desktopCompositionSchema.shape.kind,
    profile: usageEvidenceSchema,
    pixCents: centsSchema,
    offer: publicOfferSchema,
    storeCount: positive,
    offerCount: positive,
    assembly: desktopAssemblySchema,
    operatingSystem: desktopOperatingSystemSchema,
    bundle: desktopBundleContentsSchema,
    readyToUse: z.boolean(),
    readinessReasons: z.array(desktopReadinessReasonSchema),
    requiresInternalInstallation: z.boolean(),
    limitations: z.array(desktopLimitationSchema),
  })
  .refine(
    (item) =>
      item.pixCents === item.offer.pixCents &&
      item.offerCount >= item.storeCount,
    "Preço ou contagem de ofertas inconsistente no candidato montado",
  )
  .refine(
    isGuidedDesktopDeliveryCoherent,
    "Entrega, sistema, pacote e prontidão do PC montado estão incoerentes",
  );

export const desktopModalityOutcomeSchema = z.discriminatedUnion("status", [
  unavailableSchema,
  overBudgetSchema,
  z.strictObject({
    status: z.literal("recommended"),
    desktop: desktopRecommendationCandidateSchema,
  }),
  modalityErrorSchema,
]);

export const partsModalityOutcomeSchema = z
  .discriminatedUnion("status", [
    ...recommendationSchema.options,
    modalityErrorSchema,
  ])
  .superRefine((outcome, ctx) => {
    if (outcome.status !== "recommended") return;
    const verifiedTotal = computeVerifiedPartsTotal(
      outcome.configuration.items,
    );
    if (verifiedTotal !== outcome.configuration.totalCents) {
      ctx.addIssue({
        code: "custom",
        path: ["configuration", "totalCents"],
        message:
          "Total por peças deve corresponder às ofertas válidas da composição completa",
      });
    }
  });

export const commercialTotalSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("complete"),
    totalCents: centsSchema,
  }),
  z.strictObject({
    kind: z.literal("subtotal"),
    knownSubtotalCents: centsSchema,
  }),
  z.strictObject({
    kind: z.literal("unknown"),
  }),
]);

export const commercialCostItemSchema = z.enum([
  "hardware",
  "assembly",
  "operating-system-license",
  "shipping",
  "monitor",
  "keyboard",
  "mouse",
]);

export const commercialComparisonDesktopContextSchema = z.strictObject({
  assembly: desktopAssemblySchema,
  operatingSystem: desktopOperatingSystemSchema,
  bundle: desktopBundleContentsSchema,
});

export const commercialPriceComparisonSchema = z.discriminatedUnion(
  "comparable",
  [
    z.strictObject({
      comparable: z.literal(true),
      desktopCents: centsSchema,
      partsCents: centsSchema,
      differenceCents: z.int().nonnegative(),
      cheaperModality: z.enum(["desktop", "parts", "tie"]),
      includedInDesktopPackage: z
        .array(commercialCostItemSchema)
        .min(1)
        .refine(hasUniqueValues, "Itens incluídos no pacote duplicados"),
      outsideDesktopTotal: z
        .array(commercialAdditionalCostSchema)
        .min(1)
        .refine(hasUniqueValues, "Custos fora do total do montado duplicados"),
      outsidePartsTotal: z
        .array(commercialAdditionalCostSchema)
        .min(1)
        .refine(hasUniqueValues, "Custos fora do total por peças duplicados"),
      unknownCosts: z
        .array(commercialAdditionalCostSchema)
        .min(1)
        .refine(hasUniqueValues, "Custos desconhecidos duplicados"),
      promisesFinalSavings: z.literal(false),
      impliesHardwareEquivalence: z.literal(false),
      impliesPerformanceEquivalence: z.literal(false),
    }),
    z.strictObject({
      comparable: z.literal(false),
      reason: z.enum(["subtotal-incomplete", "missing-total"]),
    }),
  ],
);

export const modalityPrimaryReasonSchema = z.enum([
  "explicit-preference",
  "desktop-practicality",
  "commercial-difference",
  "desktop-requires-internal-installation",
  "desktop-has-limitations",
  "only-eligible-modality",
]);

export const modalityBudgetSummarySchema = z.strictObject({
  minimumCents: centsSchema,
  missingCents: centsSchema,
  cheapestModality: z.enum(["desktop", "parts", "tie"]),
});

export const modalityPartialFailureSchema = z.strictObject({
  modality: purchaseModalitySchema,
  reason: modalityFailureReasonSchema,
});

export const modalityPreferredBlockerSchema = z.discriminatedUnion("status", [
  z.strictObject({
    modality: purchaseModalitySchema,
    status: z.literal("over-budget"),
    minimumCents: centsSchema,
    missingCents: centsSchema,
  }),
  z.strictObject({
    modality: purchaseModalitySchema,
    status: z.literal("unavailable"),
    reason: unavailableSchema.shape.reason,
  }),
  z.strictObject({
    modality: purchaseModalitySchema,
    status: z.literal("error"),
    reason: modalityFailureReasonSchema,
  }),
]);

export const modalityDecisionStatusSchema = z.enum([
  "both-eligible",
  "single-eligible",
  "preferred-eligible",
  "preferred-blocked-alternative-available",
  "both-over-budget",
  "over-budget-and-unavailable",
  "both-unavailable",
  "partial-failure",
  "error",
]);

export const modalityDecisionSchema = z.strictObject({
  preference: purchasePreferenceSchema,
  budgetCents: centsSchema,
  status: modalityDecisionStatusSchema,
  primaryModality: purchaseModalitySchema.optional(),
  primaryReason: modalityPrimaryReasonSchema.optional(),
  review: commercialReviewSchema.optional(),
  alternativeModality: purchaseModalitySchema.optional(),
  requiresUserChoiceForAlternative: z.boolean(),
  availableModalities: z.array(purchaseModalitySchema),
  preferredBlocker: modalityPreferredBlockerSchema.optional(),
  partialFailure: modalityPartialFailureSchema.optional(),
  budgetSummary: modalityBudgetSummarySchema.optional(),
  overBudgetModality: purchaseModalitySchema.optional(),
  unavailableModality: purchaseModalitySchema.optional(),
  priceComparison: commercialPriceComparisonSchema,
  modalities: z.strictObject({
    desktop: desktopModalityOutcomeSchema,
    parts: partsModalityOutcomeSchema,
  }),
});

export type PurchaseModality = z.infer<typeof purchaseModalitySchema>;
export type PurchasePreference = z.infer<typeof purchasePreferenceSchema>;
export type ModalityRequest = z.infer<typeof modalityRequestSchema>;
export type ModalityFailureReason = z.infer<typeof modalityFailureReasonSchema>;
export type ModalityError = z.infer<typeof modalityErrorSchema>;
export type DesktopLimitation = z.infer<typeof desktopLimitationSchema>;
export type DesktopRecommendationCandidate = z.infer<
  typeof desktopRecommendationCandidateSchema
>;
export type DesktopModalityOutcome = z.infer<
  typeof desktopModalityOutcomeSchema
>;
export type DesktopAvailabilityResult =
  | {
      status: "unavailable";
      reason: "empty-catalog" | "no-profile-evidence" | "no-complete-offers";
    }
  | {
      status: "available";
      desktops: DesktopRecommendationCandidate[];
      offerIdsByDesktop: ReadonlyMap<string, readonly string[]>;
      offersByDesktop: ReadonlyMap<
        string,
        readonly DesktopRecommendationCandidate[]
      >;
    };
export type PartsModalityOutcome = z.infer<typeof partsModalityOutcomeSchema>;
export type CommercialTotal = z.infer<typeof commercialTotalSchema>;
export type CommercialCostItem = z.infer<typeof commercialCostItemSchema>;
export type CommercialAdditionalCost = z.infer<
  typeof commercialAdditionalCostSchema
>;
export type CommercialComparisonDesktopContext = z.infer<
  typeof commercialComparisonDesktopContextSchema
>;
export type CommercialPriceComparison = z.infer<
  typeof commercialPriceComparisonSchema
>;
export type ModalityPrimaryReason = z.infer<typeof modalityPrimaryReasonSchema>;
export type ModalityBudgetSummary = z.infer<typeof modalityBudgetSummarySchema>;
export type ModalityPartialFailure = z.infer<
  typeof modalityPartialFailureSchema
>;
export type ModalityPreferredBlocker = z.infer<
  typeof modalityPreferredBlockerSchema
>;
export type ModalityDecisionStatus = z.infer<
  typeof modalityDecisionStatusSchema
>;
export type ModalityDecision = z.infer<typeof modalityDecisionSchema>;

function validateBudgetOutcome(
  budgetCents: number,
  outcome: DesktopModalityOutcome | PartsModalityOutcome,
  path: "desktop" | "parts",
  ctx: z.RefinementCtx,
) {
  if (outcome.status === "over-budget") {
    if (
      outcome.minimumCents <= budgetCents ||
      outcome.missingCents !== outcome.minimumCents - budgetCents
    ) {
      ctx.addIssue({
        code: "custom",
        path: [path],
        message: "Resultado acima do teto inconsistente com o orçamento",
      });
    }
    return;
  }
  if (outcome.status !== "recommended") return;
  const total =
    "desktop" in outcome
      ? outcome.desktop.pixCents
      : outcome.configuration.totalCents;
  if (total > budgetCents) {
    ctx.addIssue({
      code: "custom",
      path: [path],
      message: "Recomendação excede o teto do orçamento informado",
    });
  }
}

function validateProfileOutcome(
  request: UsageProfile,
  outcome: DesktopModalityOutcome | PartsModalityOutcome,
  path: "desktop" | "parts",
  ctx: z.RefinementCtx,
) {
  if (outcome.status !== "recommended") return;
  const profile =
    "desktop" in outcome
      ? outcome.desktop.profile
      : outcome.configuration.profile;
  if (profileKey(profile) !== profileKey(request)) {
    ctx.addIssue({
      code: "custom",
      path: [path],
      message: "Perfil da recomendação diverge do perfil solicitado",
    });
  }
}

export const modalityDecisionInputSchema = z
  .strictObject({
    request: modalityRequestSchema,
    review: z.unknown().optional(),
    desktop: desktopModalityOutcomeSchema,
    parts: partsModalityOutcomeSchema,
  })
  .superRefine(({ request, desktop, parts }, ctx) => {
    validateBudgetOutcome(request.budgetCents, desktop, "desktop", ctx);
    validateBudgetOutcome(request.budgetCents, parts, "parts", ctx);
    validateProfileOutcome(request, desktop, "desktop", ctx);
    validateProfileOutcome(request, parts, "parts", ctx);
  });

export type ModalityDecisionInput = z.input<typeof modalityDecisionInputSchema>;

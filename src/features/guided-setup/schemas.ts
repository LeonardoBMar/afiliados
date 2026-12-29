import { z } from "zod";
import { desktopCompositionSchema } from "@/features/catalog/desktop-composition";
import { offerDisclosureSchema } from "@/features/catalog/offer-exit";
import {
  centsSchema,
  configurationSchema,
  evidenceSchema,
  guidedRequestSchema,
  modelSchema,
  offerSchema,
  overBudgetSchema,
  referenceUrlSchema,
  studyWorkEvidenceSchema,
  unavailableSchema,
  usageProfileSchema,
} from "@/features/catalog/schemas";
import {
  desktopLimitationSchema,
  modalityDecisionSchema,
  modalityErrorSchema,
  purchasePreferenceSchema,
} from "@/features/recommendations/modality-schemas";
import { recommendationPreviewScenarioSchema } from "@/features/recommendations/preview-scenarios";
import { publicOfferSchema } from "@/features/recommendations/schemas";
import { guidedReconfirmationScenarios } from "./reconfirmation/reconfirmation-scenarios";

export function matchesBudget(
  result: Pick<
    z.infer<typeof overBudgetSchema>,
    "minimumCents" | "missingCents"
  >,
  budgetCents: number,
) {
  return result.minimumCents - budgetCents === result.missingCents;
}

export const guidedRecoveryMs = 24 * 60 * 60 * 1000;

const [gaming, study] = guidedRequestSchema.options;
const purchase = {
  preference: purchasePreferenceSchema.optional(),
  readyOnly: z.boolean().optional(),
};
export const guidedPurchaseRequestSchema = z
  .discriminatedUnion("purpose", [
    gaming.extend(purchase),
    study.extend(purchase),
  ])
  .refine(
    (request) => !request.readyOnly || request.preference === "desktop",
    "Prontidão exige PC montado.",
  );
export type GuidedPurchaseRequest = z.infer<typeof guidedPurchaseRequestSchema>;

export function partsRequest(request: GuidedPurchaseRequest) {
  const parts = { ...request };
  delete parts.preference;
  delete parts.readyOnly;
  return parts;
}

export const guidedSubmissionSchema = z.strictObject({
  attemptId: z.uuidv4(),
  request: guidedPurchaseRequestSchema,
});
export type GuidedSubmission = z.infer<typeof guidedSubmissionSchema>;

export const guidedDemoScenarioSchema = z.enum([
  ...recommendationPreviewScenarioSchema.options,
  ...guidedReconfirmationScenarios,
  "falha-montado",
  "montagem-parcial",
  "demora",
  "timeout",
  "servico-indisponivel",
  "falha-transitoria",
  "recuperacao-manual",
]);
export type GuidedDemoScenario = z.infer<typeof guidedDemoScenarioSchema>;

export const guidedDemoReadSchema = z.strictObject({
  scope: z.uuidv4(),
  scenario: guidedDemoScenarioSchema,
  submission: guidedSubmissionSchema,
});
export type GuidedDemoRead = z.infer<typeof guidedDemoReadSchema>;

export const guidedDemoConsultationSchema = guidedDemoReadSchema.extend({
  restoring: z.literal(true).optional(),
});

const guidedOfferSchema = z.strictObject(publicOfferSchema.shape);
const guidedPartSchema = z
  .strictObject({
    ...modelSchema.pick({
      id: true,
      name: true,
      role: true,
      included: true,
      unitsPerKit: true,
      specifications: true,
    }).shape,
    quantity: offerSchema.shape.quantity,
    subtotalCents: centsSchema,
    offers: z.tuple([guidedOfferSchema], guidedOfferSchema),
  })
  .refine(
    ({ offers: [first, ...alternatives], subtotalCents }) =>
      first.pixCents === subtotalCents &&
      alternatives.every(({ pixCents }) => pixCents >= subtotalCents),
    "O subtotal deve corresponder ao menor preço da peça.",
  );

const referenceSchema = z.discriminatedUnion("simulated", [
  z.strictObject({ simulated: z.literal(true) }),
  z.strictObject({ simulated: z.literal(false), url: referenceUrlSchema }),
]);

const guidedMeasurementSchema = evidenceSchema.shape.benchmark
  .unwrap()
  .pick({
    fps: true,
    metric: true,
    preset: true,
    date: true,
    methodology: true,
    gameVersion: true,
    upscaling: true,
    frameGeneration: true,
  })
  .extend({ reference: referenceSchema });

const guidedGamingEvidenceSchema = evidenceSchema
  .pick({
    purpose: true,
    game: true,
    priority: true,
    resolution: true,
    rationale: true,
    preset: true,
    gameVersion: true,
    date: true,
    methodology: true,
  })
  .extend({
    reference: referenceSchema,
    benchmark: guidedMeasurementSchema.optional(),
  });
const guidedEvidenceSchema = z.discriminatedUnion("purpose", [
  guidedGamingEvidenceSchema,
  studyWorkEvidenceSchema
    .pick({
      purpose: true,
      workload: true,
      rationale: true,
      date: true,
      methodology: true,
    })
    .extend({ reference: referenceSchema }),
]);

export const guidedRecommendedSchema = z.strictObject({
  status: z.literal("recommended"),
  configuration: z
    .strictObject({
      ...configurationSchema.pick({ id: true, name: true, revision: true })
        .shape,
      items: z.array(guidedPartSchema).min(1),
      revisionToken: z.uuidv4().optional(),
      totalCents: centsSchema,
      evidence: guidedEvidenceSchema,
    })
    .refine(({ items, totalCents }) => {
      const sum = items.reduce(
        (subtotal, item) => subtotal + item.subtotalCents,
        0,
      );
      return Number.isSafeInteger(sum) && sum === totalCents;
    }, "O total deve corresponder à soma das peças em centavos."),
});

export type GuidedDesktop = z.infer<typeof guidedDesktopSchema>;
const guidedDesktopSchema = z
  .strictObject({
    revisionToken: z.uuidv4().optional(),
    profile: usageProfileSchema,
    ...configurationSchema.pick({ id: true, revision: true, name: true }).shape,
    pixCents: centsSchema,
    compositionKind: desktopCompositionSchema.shape.kind.optional(),
    readyToUse: z.boolean(),
    requiresInternalInstallation: z.boolean(),
    pendingInstallations: z.array(modelSchema.shape.role).min(1).optional(),
    limitations: z.array(desktopLimitationSchema),
    offer: guidedOfferSchema
      .pick({ id: true, store: true, seller: true })
      .extend({ disclosure: offerDisclosureSchema }),
    rationale: evidenceSchema.shape.rationale,
    benchmark: guidedMeasurementSchema.optional(),
  })
  .refine(
    (pc) =>
      pc.requiresInternalInstallation === Boolean(pc.pendingInstallations) &&
      !(pc.readyToUse && pc.requiresInternalInstallation),
    "Prontidão incoerente",
  );
const comparisonSchema = z.strictObject({
  level: z.enum(["exact", "similar", "goal"]),
  components: z
    .array(
      z.strictObject({ label: z.string().min(1), value: z.string().min(1) }),
    )
    .min(1),
  delivery: z.string(),
  system: z.string(),
  warranty: z.string().optional(),
  peripherals: z.string(),
  measurement: z
    .strictObject({
      desktop: z.number().positive(),
      parts: z.number().positive(),
    })
    .optional(),
  methodology: z.string().optional(),
  date: z.string().optional(),
});
export const guidedChoiceSchema = modalityDecisionSchema
  .pick({
    preference: true,
    primaryModality: true,
    alternativeModality: true,
    primaryReason: true,
    requiresUserChoiceForAlternative: true,
    status: true,
    budgetSummary: true,
  })
  .extend({
    comparison: comparisonSchema.optional(),
    desktop: z.discriminatedUnion("status", [
      overBudgetSchema,
      unavailableSchema,
      modalityErrorSchema,
      z.strictObject({
        status: z.literal("recommended"),
        desktop: guidedDesktopSchema,
      }),
    ]),
  });
export type GuidedChoice = z.infer<typeof guidedChoiceSchema>;
const choice = guidedChoiceSchema.optional();
export const guidedConsultationResultSchema = z.discriminatedUnion("status", [
  guidedRecommendedSchema.extend({ choice }),
  overBudgetSchema.extend({ choice }),
  unavailableSchema.partial({ reason: true }).extend({ choice }),
  modalityErrorSchema.extend({ choice }),
]);
export type GuidedConsultationResult = z.infer<
  typeof guidedConsultationResultSchema
>;
export type GuidedConsultationAction = (
  submission: GuidedSubmission,
  signal: AbortSignal,
) => Promise<unknown>;

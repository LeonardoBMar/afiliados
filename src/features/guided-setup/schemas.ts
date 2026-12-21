import { z } from "zod";
import {
  centsSchema,
  configurationSchema,
  evidenceSchema,
  gamingGuidedRequestSchema,
  guidedRequestSchema,
  modelSchema,
  offerSchema,
  overBudgetSchema,
  referenceUrlSchema,
  studyWorkEvidenceSchema,
  unavailableSchema,
} from "@/features/catalog/schemas";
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

export const guidedSubmissionSchema = z.strictObject({
  attemptId: z.uuidv4(),
  request: guidedRequestSchema,
});
export type GuidedSubmission = z.infer<typeof guidedSubmissionSchema>;
export const guidedGamingSubmissionSchema = guidedSubmissionSchema.extend({
  request: gamingGuidedRequestSchema,
});

export const guidedDemoScenarioSchema = z.enum([
  ...recommendationPreviewScenarioSchema.options,
  ...guidedReconfirmationScenarios,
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

export const guidedConsultationResultSchema = z.discriminatedUnion("status", [
  guidedRecommendedSchema,
  overBudgetSchema,
  unavailableSchema.partial({ reason: true }),
  z.strictObject({
    status: z.literal("error"),
    reason: z.enum([
      "timeout",
      "offline",
      "service-unavailable",
      "invalid-response",
      "rejected",
    ]),
  }),
]);
export type GuidedConsultationResult = z.infer<
  typeof guidedConsultationResultSchema
>;
export type GuidedConsultationAction = (
  submission: z.infer<typeof guidedGamingSubmissionSchema>,
  signal: AbortSignal,
) => Promise<unknown>;

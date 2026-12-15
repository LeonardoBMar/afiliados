import { z } from "zod";
import {
  centsSchema,
  configurationSchema,
  evidenceSchema,
  guidedRequestSchema,
  referenceUrlSchema,
  modelSchema,
  offerSchema,
} from "../catalog/schemas";

export const guidedSubmissionSchema = z.strictObject({
  attemptId: z.uuidv4(),
  request: guidedRequestSchema,
});
export type GuidedSubmission = z.infer<typeof guidedSubmissionSchema>;

const guidedPartSchema = z.strictObject({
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
});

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

const guidedEvidenceSchema = evidenceSchema
  .pick({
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

export const guidedConsultationResultSchema = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("recommended"),
    configuration: z
      .strictObject({
        ...configurationSchema.pick({ name: true, revision: true }).shape,
        items: z.array(guidedPartSchema).min(1),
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
  }),
  z.strictObject({ status: z.literal("over-budget") }),
  z.strictObject({ status: z.literal("unavailable") }),
  z.strictObject({ status: z.literal("error") }),
]);
export type GuidedConsultationResult = z.infer<
  typeof guidedConsultationResultSchema
>;
export type GuidedConsultationAction = (
  submission: GuidedSubmission,
) => Promise<GuidedConsultationResult>;

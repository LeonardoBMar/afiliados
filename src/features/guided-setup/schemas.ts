import { z } from "zod";
import {
  centsSchema,
  configurationSchema,
  guidedRequestSchema,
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
  }).shape,
  quantity: offerSchema.shape.quantity,
  subtotalCents: centsSchema,
});

export const guidedConsultationResultSchema = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("recommended"),
    configuration: z
      .strictObject({
        ...configurationSchema.pick({ name: true, revision: true }).shape,
        items: z.array(guidedPartSchema).min(1),
        totalCents: centsSchema,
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

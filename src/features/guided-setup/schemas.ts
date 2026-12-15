import { z } from "zod";
import { configurationSchema, guidedRequestSchema } from "../catalog/schemas";

export const guidedSubmissionSchema = z.strictObject({
  attemptId: z.uuidv4(),
  request: guidedRequestSchema,
});
export type GuidedSubmission = z.infer<typeof guidedSubmissionSchema>;

export const guidedConsultationResultSchema = z.union([
  z.object({
    status: z.literal("recommended"),
    configuration: z.object(
      configurationSchema.pick({ name: true, revision: true }).shape,
    ),
  }),
  z.object({ status: z.literal("over-budget") }),
  z.object({ status: z.literal("unavailable") }),
  z.strictObject({ status: z.literal("error") }),
]);
export type GuidedConsultationResult = z.infer<
  typeof guidedConsultationResultSchema
>;
export type GuidedConsultationAction = (
  submission: GuidedSubmission,
) => Promise<GuidedConsultationResult>;

import { z } from "zod";
import { guidedRequestSchema } from "../catalog/schemas";
import { recommendationSchema } from "../recommendations/schemas";

export const guidedSubmissionSchema = z.strictObject({
  attemptId: z.uuidv4(),
  request: guidedRequestSchema,
});
export type GuidedSubmission = z.infer<typeof guidedSubmissionSchema>;

export const guidedConsultationResultSchema = z.union([
  recommendationSchema,
  z.strictObject({ status: z.literal("error") }),
]);
export type GuidedConsultationResult = z.infer<
  typeof guidedConsultationResultSchema
>;
export type GuidedConsultationAction = (
  submission: GuidedSubmission,
) => Promise<GuidedConsultationResult>;

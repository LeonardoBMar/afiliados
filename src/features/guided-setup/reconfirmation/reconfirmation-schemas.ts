import { z } from "zod";
import {
  offerChangeSchema,
  productChoiceSchema,
} from "@/features/catalog/offer-exit";
import {
  centsSchema,
  overBudgetSchema,
  unavailableSchema,
} from "@/features/catalog/schemas";
import { guidedDemoReadSchema, guidedRecommendedSchema } from "../schemas";

export const guidedDemoExitDestination = "/modo-guiado/saida";

export const guidedReconfirmationSelectionSchema = z.strictObject({
  targetPartId: z.string().min(1),
  confirmedTotalCents: centsSchema,
  choices: z
    .array(
      z.strictObject({
        partId: z.string().min(1),
        offerId: z.string().min(1),
      }),
    )
    .min(1),
});

export const guidedReconfirmationInputSchema = guidedDemoReadSchema.extend({
  ...guidedReconfirmationSelectionSchema.shape,
  revisionToken: z.uuidv4(),
});
export type GuidedReconfirmationInput = z.infer<
  typeof guidedReconfirmationInputSchema
>;

export const guidedReconfirmationChangeSchema = z.strictObject({
  partId: z.string().min(1),
  reason: z.enum([
    "price",
    "store",
    "seller",
    "delivery",
    "affiliate",
    "destination",
    "expired",
    "out-of-stock",
    "seller-suspended",
    "offer",
  ]),
});
export type GuidedReconfirmationChange = z.infer<
  typeof guidedReconfirmationChangeSchema
>;

const recommendedWithToken = guidedRecommendedSchema.extend({
  configuration: guidedRecommendedSchema.shape.configuration.safeExtend({
    revisionToken: z.uuidv4(),
  }),
});

const extraChangesSchema = z
  .array(
    z.union([
      guidedReconfirmationChangeSchema,
      z.strictObject({ reason: z.literal("tower-replaced") }),
    ]),
  )
  .min(1)
  .optional();

export const guidedReconfirmationResultSchema = z.union([
  z.strictObject({
    status: z.literal("approved"),
    destination: z.literal(guidedDemoExitDestination),
    affiliate: z.boolean(),
    result: recommendedWithToken,
  }),
  z.strictObject({
    status: z.literal("blocked"),
    reason: z.literal("conditions-changed"),
    changes: z.array(guidedReconfirmationChangeSchema).min(1),
    result: recommendedWithToken,
  }),
  z.strictObject({
    status: z.literal("blocked"),
    reason: z.literal("tower-replaced"),
    changes: extraChangesSchema,
    result: recommendedWithToken,
  }),
  z.strictObject({
    status: z.literal("blocked"),
    reason: z.literal("over-budget"),
    changes: extraChangesSchema,
    result: overBudgetSchema,
  }),
  z.strictObject({
    status: z.literal("blocked"),
    reason: z.literal("unavailable"),
    changes: extraChangesSchema,
    result: unavailableSchema,
  }),
  z.strictObject({
    status: z.literal("error"),
    reason: z.enum(["rejected", "service-unavailable", "invalid-response"]),
  }),
]);
export type GuidedReconfirmationResult = z.infer<
  typeof guidedReconfirmationResultSchema
>;

export const guidedDesktopExitInputSchema = guidedDemoReadSchema.extend({
  revisionToken: z.uuidv4(),
  acceptedPartialAssembly: z.literal(true).optional(),
  desktopId: productChoiceSchema.shape.modelId,
  offerId: productChoiceSchema.shape.offerId,
});
export const guidedDesktopExitResultSchema = z.discriminatedUnion("status", [
  z.strictObject({
    ...productChoiceSchema.shape,
    revisionToken: z.uuidv4(),
    status: z.literal("approved"),
    destination: z.literal(guidedDemoExitDestination),
    affiliate: z.boolean(),
  }),
  z.strictObject({ status: z.literal("changed"), reason: offerChangeSchema }),
  z.strictObject({ status: z.literal("unavailable") }),
  z.strictObject({
    status: z.literal("error"),
    reason: z.enum(["rejected", "service-unavailable", "invalid-response"]),
  }),
]);
export type GuidedDesktopExitResult = z.infer<
  typeof guidedDesktopExitResultSchema
>;

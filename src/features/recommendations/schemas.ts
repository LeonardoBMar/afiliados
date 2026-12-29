import { z } from "zod";
import {
  centsSchema,
  configurationSchema,
  displayOfferSchema,
  modelSchema,
  offerSchema,
  overBudgetSchema,
  unavailableSchema,
  usageEvidenceSchema,
} from "@/features/catalog/schemas";

export const publicOfferSchema = displayOfferSchema.extend({
  storeId: offerSchema.shape.storeId,
  sellerKey: z.int().positive().optional(),
});

export const recommendationSchema = z.discriminatedUnion("status", [
  unavailableSchema,
  overBudgetSchema,
  z.strictObject({
    status: z.literal("recommended"),
    configuration: configurationSchema
      .pick({ id: true, revision: true, name: true })
      .extend({
        profile: usageEvidenceSchema,
        totalCents: centsSchema,
        items: z
          .array(
            z.strictObject({
              model: modelSchema,
              quantity: offerSchema.shape.quantity,
              offers: z.array(publicOfferSchema).min(1),
            }),
          )
          .min(1),
      }),
  }),
]);
export type Recommendation = z.infer<typeof recommendationSchema>;

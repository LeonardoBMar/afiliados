import { z } from "zod";
import {
  centsSchema,
  configurationSchema,
  evidenceSchema,
  modelSchema,
  offerSchema,
} from "../catalog/schemas";

const publicOfferSchema = offerSchema
  .pick({
    id: true,
    storeId: true,
    pixCents: true,
    checkedAt: true,
    affiliate: true,
  })
  .extend({ store: z.string().min(1) });

export const recommendationSchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("unavailable") }),
  z.strictObject({
    status: z.literal("over-budget"),
    minimumCents: centsSchema,
    missingCents: centsSchema,
  }),
  z.strictObject({
    status: z.literal("recommended"),
    configuration: configurationSchema
      .pick({ id: true, revision: true, name: true })
      .extend({
        profile: evidenceSchema,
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

import { z } from "zod";
import { hasUniqueValues } from "@/lib/unique-values";
import {
  catalogItemSchema,
  centsSchema,
  configurationSchema,
  modelSchema,
  offerSchema,
  usageProfileSchema,
} from "./schemas";
const referencePartSchema = catalogItemSchema.extend({
  role: modelSchema.shape.role,
  included: modelSchema.shape.included,
  unitsPerKit: modelSchema.shape.unitsPerKit,
  offerId: offerSchema.shape.id,
});
export const recommendationReferenceSchema = z.strictObject({
  origin: configurationSchema.pick({ id: true, revision: true }),
  profile: usageProfileSchema,
  budgetCents: centsSchema,
  confirmedTotalCents: centsSchema,
  items: z
    .array(referencePartSchema)
    .min(1)
    .refine((items) => hasUniqueValues(items.map((part) => part.modelId))),
});

export type RecommendationReference = z.infer<
  typeof recommendationReferenceSchema
>;

export const buildOriginSchema = configurationSchema
  .pick({ id: true, revision: true })
  .extend({
    kind: z.literal("desktop").optional(),
  });

export type BuildOrigin = z.infer<typeof buildOriginSchema>;
export const desktopImportReferenceSchema = recommendationReferenceSchema
  .pick({ profile: true, budgetCents: true })
  .extend({
    origin: buildOriginSchema.required(),
    offerId: offerSchema.shape.id,
  });
export type DesktopImportReference = z.infer<
  typeof desktopImportReferenceSchema
>;

import { z } from "zod";
import { validateCatalogReferences } from "@/features/catalog/catalog-integrity";
import {
  configurationSchema,
  coolingTypeSchema,
  modelSchema,
  offerSchema,
  peripheralCategorySchema,
  reviewConditionsSchema,
  validateConfigurations,
} from "@/features/catalog/schemas";
import { storeSchema, validateSellers } from "@/features/catalog/sellers";
const identity = modelSchema.pick({ id: true, name: true }).extend({
  status: z.enum(["published", "archived"]),
  thumbnail: z
    .string()
    .regex(/^\/radar\/[a-z]+\.webp$/)
    .optional(),
});
export const sliceSchema = z
  .strictObject({
    configurations: z.array(configurationSchema).default([]),
    desktopOrigin: z
      .strictObject({
        name: modelSchema.shape.name,
        slug: modelSchema.shape.id,
        revision: configurationSchema.shape.revision,
        verified: z.boolean(),
        priceCents: offerSchema.shape.pixCents.optional(),
      })
      .optional(),
    originalItems: configurationSchema.shape.items.optional(),
    models: z.array(
      z.discriminatedUnion("kind", [
        identity
          .extend({
            kind: z.literal("component"),
            role: modelSchema.shape.role,
            ...reviewConditionsSchema.shape,
            subcategory: coolingTypeSchema.optional(),
          })
          .refine(
            (model) =>
              (model.role === "cooling") === (model.subcategory !== undefined),
          ),
        identity.extend({
          kind: z.literal("peripheral"),
          category: peripheralCategorySchema.optional(),
        }),
        identity.extend({ kind: z.literal("accessory") }),
      ]),
    ),
    stores: z.array(storeSchema),
    offers: z.array(offerSchema),
  })
  .superRefine(validateCatalogReferences)
  .superRefine(validateSellers)
  .superRefine(({ models, configurations }, ctx) =>
    validateConfigurations(
      {
        models: models.filter((model) => model.kind === "component"),
        configurations,
      },
      ctx,
    ),
  );

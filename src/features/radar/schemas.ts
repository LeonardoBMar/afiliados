import { pageRequestSchema } from "../catalog/slices";
import { z } from "zod";
import { storeSchema, validateSellers } from "../catalog/sellers";
import { validateCatalogReferences } from "../catalog/catalog-integrity";
import { centsSchema, modelSchema, offerSchema } from "../catalog/schemas";

const id = z.string().trim().min(1);
const storeName = z.string().trim().min(1);
const modelFields = modelSchema.pick({ id: true, name: true }).extend({
  illustration: z.enum(["mouse", "keyboard", "graphics", "storage"]).optional(),
});

export const radarModelSchema = z.discriminatedUnion("kind", [
  modelFields.extend({
    kind: z.literal("component"),
    category: modelSchema.shape.role,
  }),
  modelFields.extend({
    kind: z.literal("peripheral"),
    category: z.enum(["mouse", "keyboard", "monitor", "headset", "mousepad"]),
  }),
]);

const radarOfferSchema = offerSchema.extend({
  reference: offerSchema
    .pick({
      modelId: true,
      storeId: true,
      sellerId: true,
      quantity: true,
      pixCents: true,
      checkedAt: true,
      conditional: true,
    })
    .optional(),
});

export const radarCatalogSchema = z
  .strictObject({
    stores: z.array(storeSchema),
    models: z.array(radarModelSchema),
    offers: z.array(radarOfferSchema),
  })
  .superRefine(validateCatalogReferences)
  .superRefine(validateSellers);

export const radarRequestSchema = pageRequestSchema.pick({ view: true });

const selection = z.string().regex(/^[\w-]{43}$/);

export const radarCardSchema = z.strictObject({
  model: radarModelSchema,
  offer: offerSchema
    .pick({
      id: true,
      affiliate: true,
      pixCents: true,
      checkedAt: true,
      fulfilledBy: true,
    })
    .extend({ store: storeName, seller: storeName, directSale: z.boolean() }),
  referenceCents: centsSchema.optional(),
  selection,
});

export const radarResultSchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("empty") }),
  z.strictObject({
    status: z.literal("available"),
    cards: z.array(radarCardSchema).min(1),
  }),
]);

export type RadarCatalog = z.infer<typeof radarCatalogSchema>;
export type RadarRequest = z.infer<typeof radarRequestSchema>;
export type RadarCard = z.infer<typeof radarCardSchema>;
export type RadarResult = z.infer<typeof radarResultSchema>;

export const radarSelectionSchema = z.strictObject({ modelId: id, selection });
export const radarRevalidationSchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("confirmed") }),
  z.strictObject({ status: z.literal("unavailable") }),
  z.strictObject({ status: z.literal("changed"), card: radarCardSchema }),
]);
export type RadarRevalidation = z.infer<typeof radarRevalidationSchema>;

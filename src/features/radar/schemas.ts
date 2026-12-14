import { z } from "zod";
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
      quantity: true,
      pixCents: true,
      checkedAt: true,
      conditional: true,
    })
    .optional(),
});

export const radarCatalogSchema = z
  .strictObject({
    stores: z.array(z.strictObject({ id, name: storeName })),
    models: z.array(radarModelSchema),
    offers: z.array(radarOfferSchema),
  })
  .superRefine(({ stores, models, offers }, ctx) => {
    for (const [name, records] of Object.entries({ stores, models, offers })) {
      if (new Set(records.map((row) => row.id)).size !== records.length)
        ctx.addIssue({
          code: "custom",
          path: [name],
          message: "Identificador duplicado",
        });
    }
    const storeIds = new Set(stores.map(({ id }) => id));
    const modelIds = new Set(models.map(({ id }) => id));
    offers.forEach((offer, index) => {
      if (!storeIds.has(offer.storeId) || !modelIds.has(offer.modelId))
        ctx.addIssue({
          code: "custom",
          path: ["offers", index],
          message: "Loja ou modelo inexistente",
        });
    });
  });

export const radarRequestSchema = z.strictObject({
  view: z.enum(["highlights", "all"]),
});

const selection = z.string().regex(/^[\w-]{43}$/);

export const radarCardSchema = z.strictObject({
  model: radarModelSchema,
  offer: offerSchema
    .pick({ id: true, affiliate: true, pixCents: true, checkedAt: true })
    .extend({ store: storeName }),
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

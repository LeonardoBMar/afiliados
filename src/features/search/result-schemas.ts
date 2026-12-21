import { storeIdSchema, storeSchema } from "../catalog/sellers";
import { searchRequestSchema } from "../catalog/slices";
import { z } from "zod";
import { centsSchema, gameSchema, modelSchema } from "../catalog/schemas";
import { searchCriteriaSchema } from "./search-query";
import { suggestionOptionSchema } from "./suggestion-scheduler";
const thumbnail = z
  .string()
  .regex(/^\/(?:radar|imagens\/vitrine)\/[a-z]+\.webp$/)
  .optional();
export const optionSchema = suggestionOptionSchema.extend({
  thumbnail,
  revision: z.int().positive().optional(),
  kind: z.enum([
    "category",
    "brand",
    "game",
    "product",
    "configuration",
    "correction",
  ]),
  pixCents: centsSchema.optional(),
});
export type SearchOption = z.infer<typeof optionSchema>;

export const previewSchema = searchRequestSchema.shape.preview.unwrap();
export type Preview = z.infer<typeof previewSchema>;
export const searchInput = searchRequestSchema.shape.query;
export const commercialSchema = z
  .strictObject({
    stores: z.array(storeIdSchema).optional(),
    minPriceCents: centsSchema.optional(),
    maxPriceCents: centsSchema.optional(),
    inStock: z.boolean().optional(),
    offersOnly: z.boolean().optional(),
    order: z.enum(["price-asc", "price-desc"]).optional(),
  })
  .refine(
    (f) =>
      !f.minPriceCents ||
      !f.maxPriceCents ||
      f.minPriceCents <= f.maxPriceCents,
    "Faixa inválida",
  );
export type CommercialFilters = z.infer<typeof commercialSchema>;
export const storeOptionSchema = storeSchema.pick({ id: true, name: true });
const resultItem = modelSchema.pick({ id: true, name: true }).extend({
  thumbnail,
  kind: z.enum([
    "component",
    "peripheral",
    "accessory",
    "desktop",
    "configuration",
  ]),
  familyId: modelSchema.shape.id.optional(),
  brand: modelSchema.shape.name.optional(),
  category: modelSchema.shape.name.optional(),
  otherStoreCount: z.int().nonnegative().optional(),
  store: modelSchema.shape.name.optional(),
  hardwareRevision: modelSchema.shape.name.optional(),
  revision: z.int().positive().optional(),
  pixCents: centsSchema.optional(),
  summary: z.string().optional(),
});
export type ResultItem = z.infer<typeof resultItem>;
export const resultSchema = z.strictObject({
  query: searchInput,
  filters: commercialSchema,
  stores: z.array(storeOptionSchema),
  criteria: searchCriteriaSchema,
  items: z.array(resultItem),
  brands: z.array(modelSchema.shape.name),
  game: gameSchema.optional(),
  correction: searchInput.optional(),
});
export type SearchResult = z.infer<typeof resultSchema>;

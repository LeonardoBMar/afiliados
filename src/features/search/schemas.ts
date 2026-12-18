import { z } from "zod";
import { hasUniqueValues } from "../../lib/unique-values";

const nonEmptyText = z.string().trim().min(1);
const positiveInt = z.int().positive();

export const searchableCatalogRoleSchema = z.enum([
  "cpu",
  "motherboard",
  "memory",
  "storage",
  "powerSupply",
  "case",
  "graphics",
  "cooling",
]);
export type SearchableCatalogRole = z.infer<typeof searchableCatalogRoleSchema>;

export const searchableCatalogStatusSchema = z.enum([
  "draft",
  "in-review",
  "published",
  "archived",
]);

export const searchableCatalogSubcategorySchema = z.enum([
  "ssd",
  "hdd",
  "air-cooler",
  "liquid-cooler",
  "fan",
]);

export const searchableCatalogModelSchema = z.object({
  id: nonEmptyText,
  familyId: nonEmptyText,
  name: nonEmptyText,
  role: searchableCatalogRoleSchema,
  status: searchableCatalogStatusSchema,
  subcategory: searchableCatalogSubcategorySchema.optional(),
  capacityGb: positiveInt.optional(),
  color: nonEmptyText.optional(),
  hardwareRevision: nonEmptyText.optional(),
  unitsPerKit: z.int().min(2).optional(),
  alternativeNames: z.array(nonEmptyText).optional(),
  specifications: z
    .object({
      summary: nonEmptyText,
      detail: nonEmptyText.optional(),
    })
    .optional(),
  technical: z.record(z.string(), z.unknown()).optional(),
});
export type SearchableCatalogModel = z.infer<
  typeof searchableCatalogModelSchema
>;

export const searchableCatalogModelsSchema = z
  .array(searchableCatalogModelSchema)
  .refine(
    (models) => hasUniqueValues(models.map((model) => model.id)),
    "Identificador de modelo duplicado na busca.",
  );

export const searchQuerySchema = z.string();

export const textMatchKindSchema = z.enum([
  "exact",
  "variant",
  "terms",
  "category",
]);
export type TextMatchKind = z.infer<typeof textMatchKindSchema>;

export const textMatchItemSchema = z.strictObject({
  modelId: nonEmptyText,
  familyId: nonEmptyText,
  name: nonEmptyText,
  role: searchableCatalogRoleSchema,
  matchKind: textMatchKindSchema,
});
export type TextMatchItem = z.infer<typeof textMatchItemSchema>;

export const textMatchResultSchema = z.strictObject({
  query: z.string(),
  normalizedQuery: z.string(),
  matches: z.array(textMatchItemSchema),
});
export type TextMatchResult = z.infer<typeof textMatchResultSchema>;

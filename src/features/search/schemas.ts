import { z } from "zod";
import {
  coolingTypeSchema,
  hasValidTechnicalSpecs,
  modelSchema,
  modelStatusSchema,
  storageTypeSchema,
} from "@/features/catalog/schemas";
import { hasUniqueValues } from "@/lib/unique-values";

const nonEmptyText = z.string().trim().min(1);
const positiveInt = z.int().positive();

export const searchableCatalogRoleSchema = modelSchema.shape.role;
export type SearchableCatalogRole = z.infer<typeof searchableCatalogRoleSchema>;

export const searchableCatalogStatusSchema = modelStatusSchema;

export const searchableCatalogSubcategorySchema = z.union([
  storageTypeSchema,
  coolingTypeSchema,
]);
export type SearchableCatalogSubcategory = z.infer<
  typeof searchableCatalogSubcategorySchema
>;

export const searchableCatalogModelSchema = z
  .object({
    id: nonEmptyText,
    familyId: nonEmptyText,
    name: nonEmptyText,
    brand: nonEmptyText.optional(),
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
  })
  .refine((model) => hasValidTechnicalSpecs(model.role, model.technical), {
    path: ["technical"],
    message: "Ficha técnica inválida para o papel do modelo.",
  })
  .superRefine((model, ctx) => {
    if (model.role === "storage") {
      if (!storageTypeSchema.safeParse(model.subcategory).success) {
        ctx.addIssue({
          code: "custom",
          path: ["subcategory"],
          message:
            "Modelos de armazenamento exigem subcategoria válida de armazenamento.",
        });
      }
      return;
    }

    if (model.capacityGb !== undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["capacityGb"],
        message: "Apenas modelos de armazenamento aceitam capacityGb.",
      });
    }

    if (model.role === "cooling") {
      if (!coolingTypeSchema.safeParse(model.subcategory).success) {
        ctx.addIssue({
          code: "custom",
          path: ["subcategory"],
          message:
            "Modelos de refrigeração exigem subcategoria válida de refrigeração.",
        });
      }
      return;
    }

    if (model.subcategory !== undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["subcategory"],
        message: `Modelos com papel ${model.role} não aceitam subcategoria.`,
      });
    }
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

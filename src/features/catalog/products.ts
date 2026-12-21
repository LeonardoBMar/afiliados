import { z } from "zod";
import { validateCatalogReferences } from "./catalog-integrity";
import {
  catalogSchema,
  evidenceSchema,
  modelSchema,
  modelStatusSchema,
  validateConfigurations,
} from "./schemas";
import { validateSellers } from "./sellers";

const text = modelSchema.shape.id;
export function productThumbnail(category: string) {
  if (category === "desktop") return "/imagens/vitrine/equilibrada.webp";
  if (["graphics", "storage", "mouse", "keyboard"].includes(category))
    return `/radar/${category}.webp`;
}
import { technicalSource } from "./specifications";
const productFact = z.strictObject({ value: text, source: technicalSource });
const otherProduct = modelSchema.pick({ id: true, name: true }).extend({
  familyId: text,
  brand: text.optional(),
  status: modelStatusSchema,
  category: text,
  terms: z.array(text).optional(),
  technical: z
    .strictObject({
      layout: productFact.optional(),
      switchType: productFact.optional(),
      processor: productFact.optional(),
      graphics: productFact.optional(),
      memory: productFact.optional(),
      storage: productFact.optional(),
      resolution: productFact.optional(),
      panel: productFact.optional(),
      refreshRate: productFact.optional(),
    })
    .optional(),
  kind: z.enum(["peripheral", "accessory", "desktop"]),
  profiles: z.array(evidenceSchema).optional(),
});

export const productDisplaySchema = z.union([
  catalogSchema.shape.models.element,
  otherProduct.omit({ terms: true, profiles: true }).strip(),
]);

export const productCatalogSchema = z
  .strictObject({
    ...catalogSchema.shape,
    models: z.array(
      z.union([catalogSchema.shape.models.element, otherProduct]),
    ),
  })
  .superRefine(validateCatalogReferences)
  .superRefine(validateSellers)
  .superRefine(({ models, configurations }, ctx) =>
    validateConfigurations(
      {
        models: models.filter((m) => "role" in m),
        configurations,
      },
      ctx,
    ),
  );

export type ProductCatalog = z.infer<typeof productCatalogSchema>;

export function modelThumbnail(model: ProductCatalog["models"][number]) {
  if ("role" in model) return productThumbnail(model.role);
  return productThumbnail(
    model.kind === "desktop" ? model.kind : model.category,
  );
}

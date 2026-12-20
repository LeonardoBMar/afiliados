import { z } from "zod";
import {
  catalogSchema,
  modelSchema,
  modelStatusSchema,
  validateConfigurations,
  evidenceSchema,
} from "./schemas";
import { validateCatalogReferences } from "./catalog-integrity";
import { validateSellers } from "./sellers";

const text = modelSchema.shape.id;
export function productThumbnail(category: string) {
  if (category === "desktop") return "/imagens/vitrine/equilibrada.webp";
  if (["graphics", "storage", "mouse", "keyboard"].includes(category))
    return `/radar/${category}.webp`;
}
const otherProduct = modelSchema.pick({ id: true, name: true }).extend({
  familyId: text,
  brand: text.optional(),
  status: modelStatusSchema,
  category: text,
  terms: z.array(text).optional(),
  kind: z.enum(["peripheral", "accessory", "desktop"]),
  profiles: z.array(evidenceSchema).optional(),
});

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

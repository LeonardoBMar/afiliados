import { z } from "zod";
import { validateCatalogReferences } from "./catalog-integrity";
import {
  accessoryCategorySchema,
  catalogSchema,
  modelSchema,
  modelStatusSchema,
  otherCategorySchema,
  peripheralCategorySchema,
  usageEvidenceSchema,
  validateConfigurations,
} from "./schemas";
import { validateSellers } from "./sellers";
import {
  headsetSpecsSchema,
  keyboardSpecsSchema,
  monitorSpecsSchema,
  mouseSpecsSchema,
  technicalSourceSchema,
} from "./specifications";

const text = modelSchema.shape.id;
export function productThumbnail(category: string) {
  if (category === "desktop") return "/imagens/vitrine/equilibrada.webp";
  if (["graphics", "storage", "mouse", "keyboard"].includes(category))
    return `/radar/${category}.webp`;
}
const productFact = z.strictObject({
  value: text,
  source: technicalSourceSchema,
});
const desktopSpecs = {
  processor: productFact.optional(),
  graphics: productFact.optional(),
  memory: productFact.optional(),
  storage: productFact.optional(),
};
const categoryFields = {
  computador: desktopSpecs,
  keyboard: keyboardSpecsSchema.shape,
  monitor: monitorSpecsSchema.shape,
  mouse: mouseSpecsSchema.shape,
  headset: headsetSpecsSchema.shape,
  mousepad: {},
  headphones: {},
  iem: {},
  suporte: {},
  "thermal-paste": {},
  cable: {},
  adapter: {},
  extension: {},
  hub: {},
  lighting: {},
  organizer: {},
} satisfies Record<z.infer<typeof otherCategorySchema>, z.ZodRawShape>;
const otherProduct = modelSchema.pick({ id: true, name: true }).extend({
  familyId: text,
  brand: text.optional(),
  status: modelStatusSchema,
  category: otherCategorySchema,
  terms: z.array(text).optional(),
  technical: z
    .strictObject({
      ...desktopSpecs,
      ...keyboardSpecsSchema.shape,
      ...monitorSpecsSchema.shape,
      ...mouseSpecsSchema.shape,
      ...headsetSpecsSchema.shape,
    })
    .optional(),
  kind: z.enum(["peripheral", "accessory", "desktop"]),
  profiles: z.array(usageEvidenceSchema).optional(),
});

// O catálogo valida a ficha na origem. A projeção de exibição tolera atributos extras
// de outras categorias e mostra apenas os campos aplicáveis.
function matchesTechnicalFields({
  category,
  technical,
}: z.infer<typeof otherProduct>) {
  return (
    !technical ||
    Object.keys(technical).every((key) =>
      Object.hasOwn(categoryFields[category], key),
    )
  );
}
function matchesCategory({ kind, category }: z.infer<typeof otherProduct>) {
  if (kind === "desktop") return category === "computador";
  const schema =
    kind === "accessory" ? accessoryCategorySchema : peripheralCategorySchema;
  return schema.safeParse(category).success;
}

export const productDisplaySchema = z.union([
  catalogSchema.shape.models.element,
  otherProduct
    .omit({ terms: true, profiles: true })
    .strip()
    .refine(matchesCategory),
]);

export const productCatalogSchema = z
  .strictObject({
    ...catalogSchema.shape,
    models: z.array(
      z.union([
        catalogSchema.shape.models.element,
        otherProduct.refine(matchesCategory).refine(matchesTechnicalFields),
      ]),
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

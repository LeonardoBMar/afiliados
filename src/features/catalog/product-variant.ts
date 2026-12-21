import { compareId } from "./availability";
import { recordsForModels, variantSelectionSchema } from "./slices";
import type { ProductCatalog } from "./products";

type Product = ProductCatalog["models"][number];
export function isPublishedVariant(model: Product, familyId: string) {
  return model.status === "published" && model.familyId === familyId;
}

// Os IDs identificam os anúncios da variante. A elegibilidade cabe a indexOffers.
export function resolveProductVariant(catalog: ProductCatalog, input: unknown) {
  const selection = variantSelectionSchema.safeParse(input);
  if (!selection.success) return undefined;
  const { originModelId, modelId } = selection.data;
  const origin = catalog.models.find((entry) => entry.id === originModelId);
  if (origin?.status !== "published") return undefined;

  const { models, offers } = recordsForModels(catalog, new Set([modelId]));
  const model = models[0];
  if (!model || !isPublishedVariant(model, origin.familyId)) return undefined;

  return { model, offerIds: offers.map((offer) => offer.id).sort(compareId) };
}

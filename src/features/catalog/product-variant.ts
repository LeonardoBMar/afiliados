import { z } from "zod";
import { compareId } from "./availability";
import { modelSchema } from "./schemas";
import { recordsForModels } from "./slices";
import type { ProductCatalog } from "./products";

const selectionSchema = z.strictObject({
  originModelId: modelSchema.shape.id,
  modelId: modelSchema.shape.id,
});

// Os IDs identificam os anúncios da variante. A elegibilidade cabe a indexOffers.
export function resolveProductVariant(catalog: ProductCatalog, input: unknown) {
  const selection = selectionSchema.safeParse(input);
  if (!selection.success) return undefined;
  const { originModelId, modelId } = selection.data;
  const origin = catalog.models.find((entry) => entry.id === originModelId);
  if (origin?.status !== "published") return undefined;

  const { models, offers } = recordsForModels(catalog, new Set([modelId]));
  const model = models[0];
  if (model?.status !== "published" || origin.familyId !== model.familyId)
    return undefined;

  return { model, offerIds: offers.map((offer) => offer.id).sort(compareId) };
}

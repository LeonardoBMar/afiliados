import { z } from "zod";
import { compareId } from "./availability";
import { modelSchema, type Catalog } from "./schemas";
import { recordsForModels } from "./slices";

const selectionSchema = z.strictObject({
  originModelId: modelSchema.shape.id,
  modelId: modelSchema.shape.id,
});

// O catálogo já passou por catalogSchema. Os IDs não comprovam disponibilidade.
export function resolveProductVariant(catalog: Catalog, input: unknown) {
  const { originModelId, modelId } = selectionSchema.parse(input);
  const origin = catalog.models.find((entry) => entry.id === originModelId);
  if (origin?.status !== "published") return undefined;

  const { models, offers } = recordsForModels(catalog, new Set([modelId]));
  const model = models[0];
  if (model?.status !== "published" || origin.familyId !== model.familyId)
    return undefined;

  return { model, offerIds: offers.map((offer) => offer.id).sort(compareId) };
}

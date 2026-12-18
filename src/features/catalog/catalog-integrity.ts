import type { z } from "zod";
import { hasUniqueValues } from "../../lib/unique-values";

export { hasUniqueValues };

type Identified = { id: string };
type OfferReference = Identified & { storeId: string; modelId: string };

export function validateCatalogReferences(
  data: {
    stores: readonly Identified[];
    models: readonly Identified[];
    offers: readonly OfferReference[];
  },
  ctx: z.RefinementCtx,
) {
  for (const [name, records] of Object.entries({
    stores: data.stores,
    models: data.models,
    offers: data.offers,
  })) {
    if (!hasUniqueValues(records.map((row) => row.id))) {
      ctx.addIssue({
        code: "custom",
        path: [name],
        message: "Identificador duplicado",
      });
    }
  }

  const storeIds = new Set(data.stores.map((store) => store.id));
  const modelIds = new Set(data.models.map((model) => model.id));
  data.offers.forEach((offer, index) => {
    if (!storeIds.has(offer.storeId) || !modelIds.has(offer.modelId)) {
      ctx.addIssue({
        code: "custom",
        path: ["offers", index],
        message: "Loja ou modelo inexistente",
      });
    }
  });
}

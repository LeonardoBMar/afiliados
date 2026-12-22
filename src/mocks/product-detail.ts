import { categoryImages } from "@/features/catalog/product-detail";
import { recordsForModels } from "@/features/catalog/slices";
import { expiredAtBoundary } from "./catalog";
import { graphicsEvidence } from "./offer-evidence";
import { createProductCatalog } from "./products";
import { addStorageVariant } from "./storage-variants";
import { directId, partnerId } from "./stores";
import type { detailRequestSchema } from "@/features/catalog/slices";
import type { z } from "zod";

export type DetailScenario =
  | "benefits"
  | "missing-image"
  | "expired"
  | "out-of-stock"
  | "marketplace"
  | "failure";

export function createDetailSlice(
  { modelId }: z.infer<typeof detailRequestSchema>,
  scenario?: DetailScenario,
) {
  if (scenario === "failure") throw new Error("Falha simulada no catálogo.");
  const catalog = createProductCatalog();
  addStorageVariant(catalog);
  const { offers, stores, models } = recordsForModels(
    catalog,
    new Set([modelId]),
  );
  const model = models[0];
  for (const row of offers) {
    if (scenario === "expired") row.checkedAt = expiredAtBoundary;
    if (scenario === "out-of-stock") row.inStock = false;
  }
  if (scenario === "marketplace") {
    const partner = offers.find((row) => row.sellerId === partnerId);
    if (partner)
      offers.push({
        ...partner,
        id: `${partner.id}-direct`,
        sellerId: directId,
        reference: undefined,
        pixCents: partner.pixCents + 1000,
      });
  }
  return {
    modelId,
    configurations: [],
    evidence:
      scenario === "benefits"
        ? graphicsEvidence(offers, 184_900).evidence
        : undefined,
    models: catalog.models.filter((item) => item.familyId === model?.familyId),
    stores,
    offers,
    images: model && scenario !== "missing-image" ? modelImages(model) : [],
  };
}

function modelImages(model: Parameters<typeof categoryImages>[0]) {
  const modelId = model.id;
  if (modelId !== "storage" && modelId !== "storage-2")
    return categoryImages(model);
  return ["frente", "detalhe"].map((view) => ({
    kind: "render",
    modelId,
    src: `/imagens/produtos/ssd-${modelId === "storage" ? "1" : "2"}tb-${view}.webp`,
    rights: "owned",
    source: "KuroTech BR",
  }));
}

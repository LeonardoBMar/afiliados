import { sourceScenario } from "@/features/catalog/detail-scenario";
import { categoryImages } from "@/features/catalog/product-detail";
import { recordsForModels } from "@/features/catalog/slices";
import { expiredAtBoundary } from "./catalog";
import { towerInclusions } from "./catalog-specifications";
import { createDesktopMarket } from "./desktop-offers";
import { createAtlasCondition, createAtlasRevision } from "./desktop-revision";
import { graphicsEvidence } from "./offer-evidence";
import { createProductCatalog } from "./products";
import { addStorageVariant } from "./storage-variants";
import { directId, offer, partnerId } from "./stores";
import type { BuildDetail } from "@/features/catalog/detail-scenario";
import type { Offer } from "@/features/catalog/schemas";
import type { detailRequestSchema } from "@/features/catalog/slices";
import type { z } from "zod";

export type DetailScenario =
  | "preco"
  | "vendedor"
  | "destino"
  | "afiliacao"
  | "variante"
  | "estoque"
  | "benefits"
  | "missing-image"
  | "expired"
  | "out-of-stock"
  | "marketplace"
  | "failure";

function createDetailCatalog() {
  const catalog = createProductCatalog();
  addStorageVariant(catalog);
  return catalog;
}
export function createWorkbenchSlice(ids: ReadonlySet<string>) {
  return {
    models: createDetailCatalog().models.filter((model) => ids.has(model.id)),
    inclusions: towerInclusions,
  };
}

export function createBuildCatalog(modelIds: string[], detail?: BuildDetail) {
  const catalog = createDetailCatalog();
  for (const modelId of modelIds) addMarketplaceOffer(catalog.offers, modelId);
  if (detail && modelIds.includes(detail.modelId)) {
    const { offers, models } = recordsForModels(
      catalog,
      new Set([detail.modelId]),
    );
    applyChange(offers, models[0], sourceScenario(detail.scenario));
  }
  return catalog;
}
export function createDetailSlice(
  { modelId }: z.infer<typeof detailRequestSchema>,
  scenario?: DetailScenario,
  includeMarketplace = false,
) {
  if (scenario === "failure") throw new Error("Falha simulada no catálogo.");
  if (modelId === "atlas-g" || modelId === "atlas-g-flex")
    return desktopSlice(modelId, scenario);
  const catalog = createDetailCatalog();
  const { offers, stores, models } = recordsForModels(
    catalog,
    new Set([modelId]),
  );
  const model = models[0];
  if (includeMarketplace || scenario === "marketplace")
    addMarketplaceOffer(offers, modelId);
  applyChange(offers, model, scenario);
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

function addMarketplaceOffer(offers: Offer[], modelId: string) {
  const partner = offers.find(
    (row) => row.modelId === modelId && row.sellerId === partnerId,
  );
  if (partner)
    offers.push({
      ...partner,
      id: `${partner.id}-direct`,
      sellerId: directId,
      reference: undefined,
      pixCents: partner.pixCents + 1000,
    });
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

function applyChange(
  offers: Offer[],
  model: Parameters<typeof categoryImages>[0] | undefined,
  scenario?: DetailScenario,
) {
  applyOfferChange(offers, scenario);
  if (scenario === "variante" && model && "role" in model)
    model.hardwareRevision = "B2";
}
function applyOfferChange(offers: Offer[], scenario?: DetailScenario) {
  for (const row of offers) {
    if (scenario === "preco") row.pixCents += 1000;
    if (scenario === "vendedor" && row.sellerId === partnerId) {
      row.sellerId = directId;
      row.reference = undefined;
    }
    if (scenario === "destino") row.url += "-novo";
    if (scenario === "afiliacao") row.affiliate = !row.affiliate;
    if (scenario === "expired") row.checkedAt = expiredAtBoundary;
    if (scenario === "estoque" || scenario === "out-of-stock")
      row.inStock = false;
  }
}

function desktopSlice(modelId: string, scenario?: DetailScenario) {
  const { catalog, conditions } = createDesktopMarket("alternative");
  const desktop =
    modelId === "atlas-g-flex" ? flexDesktop() : configuredDesktop(conditions);
  catalog.models.push({
    id: "atlas-g-flex",
    familyId: "atlas",
    name: "Atlas G Flex",
    brand: "Atlas",
    status: "published",
    kind: "desktop",
    category: "computador",
  });
  catalog.offers.push(offer("atlas-g-flex", 1, 429_000));
  const { models, offers, stores } = recordsForModels(
    catalog,
    new Set([modelId]),
  );
  const model = models[0];
  applyChange(offers, model, scenario);
  const ids = new Set<string>(
    desktop.revision.composition.items.map((item) => item.modelId),
  );
  return {
    modelId,
    evidence: undefined,
    configurations: [],
    models: catalog.models.filter(
      (item) => item.familyId === "atlas" || ids.has(item.id),
    ),
    stores,
    offers,
    images: model && scenario !== "missing-image" ? modelImages(model) : [],
    desktop,
  };
}

function flexDesktop() {
  const modelId = "atlas-g-flex";
  const base = createAtlasCondition();
  const revision = createAtlasRevision();
  const variable = {
    ...revision,
    desktopId: modelId,
    composition: {
      kind: "variable",
      items: revision.composition.items.filter(
        (item) => item.role !== "storage",
      ),
      gaps: [
        {
          role: "storage",
          kind: "variable",
          summary: "SSD de 1 TB conforme estoque",
          source: base.source,
        },
      ],
    },
  };
  return {
    revision: variable,
    conditions: [
      { ...base, desktopId: modelId, offerId: "oferta-atlas-g-flex" },
    ],
  };
}

function configuredDesktop(
  conditions: ReturnType<typeof createDesktopMarket>["conditions"],
) {
  const base = createAtlasCondition();
  return {
    revision: createAtlasRevision(),
    baseline: createAtlasRevision(),
    conditions: [
      ...conditions.map((item) =>
        item.offerId === base.offerId
          ? {
              ...item,
              warranty:
                "Loja A · 12 meses contra defeitos de fabricação mediante nota fiscal (termo simulado do vendedor).",
            }
          : {
              ...item,
              source: {
                kind: "seller",
                reference: "Anúncio simulado da Orbital",
              },
            },
      ),
      {
        ...base,
        offerId: "oferta-atlas-g-loja-b",
        storeId: "loja-b",
        source: {
          kind: "seller",
          reference: "Anúncio simulado da loja B",
        },
        assembly: {
          status: "partial-assembly",
          pendingInstallations: ["graphics"],
        },
      },
    ],
  };
}

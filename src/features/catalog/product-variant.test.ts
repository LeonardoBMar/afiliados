import { expect, it } from "vitest";
import { referenceTime } from "../../mocks/catalog";
import { createProductCatalog } from "../../mocks/products";
import { createStorageVariantCatalog } from "../../mocks/storage-variants";
import { indexOffers } from "./availability";
import { resolveProductVariant } from "./product-variant";
import { catalogSchema } from "./schemas";
import type { Catalog } from "./schemas";

const selection = { originModelId: "storage", modelId: "storage-2" };

function drivesWithVariant(
  variant: Partial<Pick<Catalog["models"][number], "familyId" | "status">>,
) {
  const catalog = createStorageVariantCatalog();
  const target = catalog.models.find((model) => model.id === selection.modelId);
  if (!target) throw new Error("SSD de 2 TB ausente");
  Object.assign(target, variant);
  return catalogSchema.parse(catalog);
}

it("troca 1 TB por 2 TB na mesma família e isola a ficha e as ofertas do SSD escolhido", () => {
  expect(
    resolveProductVariant(createStorageVariantCatalog(), selection),
  ).toMatchObject({
    model: {
      id: "storage-2",
      familyId: "series-storage",
      capacityGb: 2000,
      technical: {
        protocol: { source: { reference: "Ficha simulada de storage-2" } },
      },
      specifications: { summary: "2 TB em formato M.2" },
    },
    offerIds: ["nova-2"],
  });
});

it("rejeita um homônimo de outra família mesmo com preço igual", () => {
  const catalog = drivesWithVariant({ familyId: "other-series" });
  expect(resolveProductVariant(catalog, selection)).toBeUndefined();
});

it.each(["draft", "in-review", "archived"] as const)(
  "impede uma nova seleção com modelo %s",
  (status) => {
    const catalog = drivesWithVariant({ status });

    expect(resolveProductVariant(catalog, selection)).toBeUndefined();
    expect(
      resolveProductVariant(catalog, {
        originModelId: "storage-2",
        modelId: "storage",
      }),
    ).toBeUndefined();
  },
);

it("independe da ordem das referências e preserva os dados recebidos", () => {
  const catalog = createStorageVariantCatalog();
  const offer = catalog.offers.find((entry) => entry.id === "nova-2");
  if (!offer) throw new Error("Oferta ausente");
  catalog.offers.push({ ...offer, id: "nova-1", quantity: 2, inStock: false });
  const reversed = {
    ...catalog,
    models: catalog.models.toReversed(),
    offers: catalog.offers.toReversed(),
  };
  const before = structuredClone(catalog);
  const result = resolveProductVariant(catalog, selection);
  expect(result?.offerIds).toEqual(["nova-1", "nova-2"]);
  expect(resolveProductVariant(reversed, selection)).toEqual(result);
  expect(catalog).toEqual(before);
});

it("mantém a escolha publicada sem oferta mesmo com o SSD de origem à venda", () => {
  const catalog = createStorageVariantCatalog();
  catalog.offers = catalog.offers.filter((offer) => offer.id !== "nova-2");
  expect(resolveProductVariant(catalog, selection)).toMatchObject({
    model: { id: "storage-2", capacityGb: 2000 },
    offerIds: [],
  });
});

it("mantém a variante esgotada sem herdar o preço ou a oferta do SSD de origem", () => {
  const catalog = createStorageVariantCatalog();
  const listing = catalog.offers.find((entry) => entry.id === "nova-2");
  if (!listing) throw new Error("Oferta ausente");
  listing.inStock = false;
  const model = catalog.models.find((entry) => entry.id === "storage-2");
  const select = indexOffers(catalog, Date.parse(referenceTime));
  expect(select("storage", 1).offers).not.toHaveLength(0);
  expect(select("storage-2", 1).offers).toHaveLength(0);
  expect(resolveProductVariant(catalog, selection)).toEqual({
    model,
    offerIds: ["nova-2"],
  });
});

it.each(["originModelId", "modelId"])(
  "recusa %s desconhecido sem escolher outro modelo",
  (field) => {
    expect(
      resolveProductVariant(createStorageVariantCatalog(), {
        ...selection,
        [field]: "missing",
      }),
    ).toBeUndefined();
  },
);

it.each([
  { ...selection, modelId: "  " },
  { ...selection, originModelId: 1 },
  { ...selection, familyId: "series-storage" },
])("valida o pedido %# e obtém a família somente do catálogo", (input) => {
  const catalog = createStorageVariantCatalog();
  expect(resolveProductVariant(catalog, input)).toBeUndefined();
});

it.each([
  ["peripheral", "vector-m2", "vector-m2", ["vector-m2-pulso"]],
  ["accessory", "arc-base", "arc-desk", []],
  ["desktop", "atlas-g", "atlas-g", ["oferta-atlas-g"]],
] as const)(
  "resolve %s pelo catálogo unificado",
  (kind, originModelId, modelId, offerIds) => {
    const result = resolveProductVariant(createProductCatalog(), {
      originModelId,
      modelId,
    });
    expect(result).toMatchObject({ model: { kind, id: modelId }, offerIds });
  },
);

it("preserva a revisão da variante e os dois módulos de um único kit", () => {
  const catalog = createProductCatalog();
  const kit = catalog.models.find((model) => model.id === "flux-d32");
  if (!kit || !("role" in kit)) throw new Error("Kit ausente");
  kit.hardwareRevision = "B";
  const result = resolveProductVariant(catalog, {
    originModelId: "flux-d16",
    modelId: "flux-d32",
  });
  expect(result).toMatchObject({
    model: {
      id: "flux-d32",
      hardwareRevision: "B",
      unitsPerKit: 2,
      technical: { moduleCapacity: { value: 16, unit: "GB" } },
    },
    offerIds: [],
  });
});

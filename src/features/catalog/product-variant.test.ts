import { expect, it } from "vitest";
import { ZodError } from "zod";
import { createCatalog } from "../../mocks/catalog";
import { resolveProductVariant } from "./product-variant";
import { catalogSchema, type Catalog } from "./schemas";

const selection = { originModelId: "storage", modelId: "storage-2" };

function drives(
  variant: Partial<Pick<Catalog["models"][number], "familyId" | "status">> = {},
) {
  const catalog = createCatalog("single");
  const drive = catalog.models.find((model) => model.id === "storage");
  const listing = catalog.offers.find((offer) => offer.modelId === "storage");
  if (drive?.role !== "storage" || !listing)
    throw new Error("SSD ou oferta ausente");

  drive.name = "SSD Nova";
  catalog.models.push({
    ...drive,
    ...variant,
    id: "storage-2",
    capacityGb: 2000,
    capacitySource: { kind: "manufacturer", reference: "Ficha Nova 2 TB" },
    specifications: { summary: "2 TB em formato M.2" },
  });
  catalog.offers.push({ ...listing, id: "nova-2", modelId: "storage-2" });
  return catalogSchema.parse(catalog);
}

it("troca 1 TB por 2 TB na mesma família e isola a ficha e as ofertas do SSD escolhido", () => {
  expect(resolveProductVariant(drives(), selection)).toMatchObject({
    model: {
      id: "storage-2",
      familyId: "series-storage",
      capacityGb: 2000,
      specifications: { summary: "2 TB em formato M.2" },
    },
    offerIds: ["nova-2"],
  });
});

it("rejeita um homônimo de outra família mesmo com preço igual", () => {
  const catalog = drives({ familyId: "other-series" });
  expect(resolveProductVariant(catalog, selection)).toBeUndefined();
});

it.each(["draft", "in-review", "archived"] as const)(
  "impede uma nova seleção com modelo %s",
  (status) => {
    const catalog = drives({ status });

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
  const catalog = drives();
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
  const catalog = drives();
  catalog.offers = catalog.offers.filter((offer) => offer.id !== "nova-2");
  expect(resolveProductVariant(catalog, selection)).toMatchObject({
    model: { id: "storage-2", capacityGb: 2000 },
    offerIds: [],
  });
});

it("mantém a variante esgotada sem herdar o preço ou a oferta do SSD de origem", () => {
  const catalog = drives();
  const listing = catalog.offers.find((entry) => entry.id === "nova-2");
  if (!listing) throw new Error("Oferta ausente");
  listing.inStock = false;
  const model = catalog.models.find((entry) => entry.id === "storage-2");
  expect(resolveProductVariant(catalog, selection)).toEqual({
    model,
    offerIds: ["nova-2"],
  });
});

it.each(["originModelId", "modelId"])(
  "recusa %s desconhecido sem escolher outro modelo",
  (field) => {
    expect(
      resolveProductVariant(drives(), { ...selection, [field]: "missing" }),
    ).toBeUndefined();
  },
);

it.each([
  { ...selection, modelId: "  " },
  { ...selection, originModelId: 1 },
  { ...selection, familyId: "series-storage" },
])("valida o pedido %# e obtém a família somente do catálogo", (input) => {
  const catalog = drives();
  expect(() => resolveProductVariant(catalog, input)).toThrow(ZodError);
});

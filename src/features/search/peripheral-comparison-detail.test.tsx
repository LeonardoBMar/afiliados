// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  categoryImages,
  createProductDetailQuery,
  offerReference,
} from "@/features/catalog/product-detail";
import { createProductOfferCheck } from "@/features/catalog/product-offer-check";
import { recordsForModels } from "@/features/catalog/slices";
import { catalogClock } from "@/mocks/catalog-clock";
import { createPeripheralCatalog } from "@/mocks/peripheral-catalog";
import { ComparisonTable } from "./comparison-table";
import { readFilters } from "./navigation";
import { createOfferCheck } from "./offers";
import { createSearchQuery } from "./queries";
import type { ProductCatalog } from "@/features/catalog/products";
import type { CatalogSource } from "@/features/catalog/read";

vi.mock("./actions", () => ({ checkSearchOffer: vi.fn() }));
afterEach(cleanup);

function parseFilters(queryString: string) {
  const parsed = readFilters(new URLSearchParams(queryString));
  if (!parsed.success) throw parsed.error;
  return parsed.data;
}

function createDetailSliceFromCatalog(
  catalog: ProductCatalog,
  modelId: string,
) {
  const { offers, stores, models } = recordsForModels(
    catalog,
    new Set([modelId]),
  );
  const model = models[0];
  return {
    modelId,
    configurations: [],
    models: catalog.models.filter((item) => item.familyId === model?.familyId),
    stores,
    offers,
    images: model ? categoryImages(model) : [],
  };
}

function createCatalogEndpoints(catalog: ProductCatalog) {
  const source = {
    clock: catalogClock,
    load: async (request?: Parameters<CatalogSource["load"]>[0]) => {
      if (request?.kind === "detail")
        return createDetailSliceFromCatalog(catalog, request.modelId);
      return catalog;
    },
  };
  return {
    search: createSearchQuery(source),
    checkSearchOffers: createOfferCheck(source),
    readDetail: createProductDetailQuery(source),
    checkDetailOffer: createProductOfferCheck(source),
  };
}

it("preserva modelo, variante, loja, vendedor e preço na comparação ao filtrar e ordenar periféricos", async () => {
  const catalog = createPeripheralCatalog();
  const { search, checkSearchOffers } = createCatalogEndpoints(catalog);

  const allAsc = await search(
    "",
    undefined,
    parseFilters("categoria=mouse&peso=58+g&peso=74+g&ordem=menor-preco"),
  );
  expect(allAsc.items.map((item) => item.id)).toEqual([
    "vector-m2",
    "vector-m2-wired",
  ]);
  expect(allAsc.items).toMatchObject([
    {
      id: "vector-m2",
      familyId: "vector-m",
      store: "Pulso Digital",
      pixCents: 24_990,
      attributes: {
        peso: "58 g",
        conexao: "Sem fio 2,4 GHz",
        "taxa-consulta": "4000 Hz",
      },
    },
    {
      id: "vector-m2-wired",
      familyId: "vector-m",
      store: "Orbital Hardware",
      pixCents: 26_500,
      attributes: {
        peso: "74 g",
        conexao: "Com fio USB",
        "taxa-consulta": "1000 Hz",
      },
    },
  ]);

  const onReturn = vi.fn();
  const view = render(
    <ComparisonTable
      items={allAsc.items}
      query=""
      filters={allAsc.filters}
      onReturn={onReturn}
    />,
  );
  expect(
    screen
      .getByRole("link", { name: "Vector M2 Wireless" })
      .getAttribute("href"),
  ).toMatch(/^\/produto\/vector-m2\?oferta=[\w-]{43}$/);
  expect(
    screen
      .getByRole("link", { name: "Vector M2 Com Fio" })
      .getAttribute("href"),
  ).toMatch(/^\/produto\/vector-m2-wired\?oferta=[\w-]{43}$/);
  expect(
    screen.getByRole("row", { name: /Peso Diferença 58 g 74 g/ }),
  ).toBeTruthy();
  expect(
    screen.getByRole("row", {
      name: /Taxa de consulta Diferença 4000 Hz 1000 Hz/,
    }),
  ).toBeTruthy();
  expect(screen.getByText("58 g").classList.contains("text-right")).toBe(true);
  expect(
    screen.getByRole("row", {
      name: /Loja Diferença Pulso Digital Orbital Hardware/,
    }),
  ).toBeTruthy();
  expect(
    screen.getByRole("row", { name: "Sensor Não informado Não informado" }),
  ).toBeTruthy();
  expect(
    screen.getByRole("row", {
      name: "Vendedor Diferença Pulso Digital Parceiro Orbital",
    }),
  ).toBeTruthy();
  expect(screen.getByText(/249,90/)).toBeTruthy();
  expect(screen.getByText(/265,00/)).toBeTruthy();

  const orbitalAsc = await search(
    "",
    undefined,
    parseFilters(
      "categoria=mouse&peso=58+g&peso=74+g&loja=orbital&ordem=menor-preco",
    ),
  );
  expect(orbitalAsc.items.map((item) => item.id)).toEqual([
    "vector-m2-wired",
    "vector-m2",
  ]);
  expect(orbitalAsc.items).toMatchObject([
    { id: "vector-m2-wired", store: "Orbital Hardware", pixCents: 26_500 },
    { id: "vector-m2", store: "Orbital Hardware", pixCents: 27_990 },
  ]);

  const weightCell = screen.getByRole("cell", { name: "58 g" });
  view.rerender(
    <ComparisonTable
      items={orbitalAsc.items}
      query=""
      filters={orbitalAsc.filters}
      onReturn={onReturn}
    />,
  );
  expect(screen.getByRole("cell", { name: "58 g" })).toBe(weightCell);
  expect(weightCell.previousElementSibling?.textContent).toBe("74 g");
  expect(screen.getByText(/279,90/)).toBeTruthy();

  const orbitalDesc = await search(
    "",
    undefined,
    parseFilters(
      "categoria=mouse&peso=58+g&peso=74+g&loja=orbital&ordem=maior-preco",
    ),
  );
  expect(orbitalDesc.items.map((item) => item.id)).toEqual([
    "vector-m2",
    "vector-m2-wired",
  ]);

  const wirelessOffers = await checkSearchOffers({
    modelId: "vector-m2",
    stores: orbitalAsc.filters.stores,
  });
  expect(wirelessOffers).toMatchObject({
    status: "available",
    offers: [
      {
        offer: {
          store: "Orbital Hardware",
          seller: "Parceiro Orbital",
          directSale: false,
          fulfilledBy: "platform",
          pixCents: 27_990,
        },
      },
    ],
  });
});

it("preserva modelo, variante, vendedor e preço ao abrir os detalhes de um periférico filtrado e ordenado", async () => {
  const catalog = createPeripheralCatalog();
  const { search, readDetail, checkDetailOffer } =
    createCatalogEndpoints(catalog);

  const filtered = await search(
    "",
    undefined,
    parseFilters(
      "categoria=keyboard&rapid-trigger=Presente&rapid-trigger=Ausente&loja=orbital&ordem=menor-preco",
    ),
  );
  expect(filtered.items.map((item) => item.id)).toEqual([
    "axis-k75",
    "axis-k75-tkl",
  ]);
  expect(filtered.items[1]).toMatchObject({
    id: "axis-k75-tkl",
    name: "Axis K75 TKL Wireless",
    familyId: "axis-k",
    store: "Orbital Hardware",
    pixCents: 62_990,
    attributes: {
      layout: "ANSI",
      switch: "Tátil",
      tamanho: "TKL",
      conexao: "Sem fio 2,4 GHz",
      "rapid-trigger": "Ausente",
    },
  });

  render(
    <ComparisonTable
      items={filtered.items}
      query=""
      filters={filtered.filters}
      onReturn={vi.fn()}
    />,
  );
  const href = screen
    .getByRole("link", { name: "Axis K75 TKL Wireless" })
    .getAttribute("href");
  expect(href).toMatch(/^\/produto\/axis-k75-tkl\?oferta=/);

  const detail = await readDetail({ modelId: "axis-k75-tkl" });
  if (detail.status !== "available") throw new Error("Detalhe indisponível");
  expect(detail.model).toMatchObject({
    id: "axis-k75-tkl",
    name: "Axis K75 TKL Wireless",
    familyId: "axis-k",
    category: "keyboard",
    technical: {
      layout: { value: "ANSI" },
      switchType: { value: "Tátil" },
      size: { value: "TKL" },
      connection: { value: "Sem fio 2,4 GHz" },
      rapidTrigger: { state: "absent" },
    },
  });
  expect(detail.variants.map((variant) => variant.id)).toEqual([
    "axis-k75",
    "axis-k75-tkl",
  ]);
  const orbitalOffer = detail.offers.find(
    (entry) => entry.offer.store === "Orbital Hardware",
  );
  if (!orbitalOffer) throw new Error("Oferta Orbital ausente");
  expect(orbitalOffer.offer).toMatchObject({
    store: "Orbital Hardware",
    seller: "Parceiro Orbital",
    directSale: false,
    fulfilledBy: "platform",
    pixCents: 62_990,
  });

  expect(new URL(href ?? "", location.href).searchParams.get("oferta")).toBe(
    orbitalOffer.selection,
  );
  const reference = offerReference(detail, orbitalOffer);
  expect(
    await checkDetailOffer(
      { modelId: detail.model.id, offerId: orbitalOffer.offer.id },
      reference,
    ),
  ).toMatchObject({
    status: "confirmed",
    offer: {
      store: "Orbital Hardware",
      seller: "Parceiro Orbital",
      pixCents: 62_990,
    },
  });

  const stored = catalog.models.find((item) => item.id === "axis-k75-tkl");
  if (!stored || !("kind" in stored) || !stored.technical)
    throw new Error("Modelo ausente");
  stored.technical.rapidTrigger = {
    state: "present",
    source: { kind: "manual", reference: "Revisão técnica" },
  };
  expect(
    await checkDetailOffer(
      { modelId: detail.model.id, offerId: orbitalOffer.offer.id },
      reference,
    ),
  ).toMatchObject({ status: "changed", reason: "variant" });
});

import { createCatalogSample } from "../../mocks/catalog-sample";
import { createProductCatalog } from "../../mocks/products";
import { catalogClock } from "../../mocks/catalog-clock";
import { createSearchQuery } from "./queries";
import { expect, it } from "vitest";
import { readFilters, listUrl } from "./navigation";
import {
  positions,
  selectionPage,
  restoreSelection,
  clearFilters,
} from "./selection";

it("só conserva a posição com uma referência válida da mesma origem nesta aba", () => {
  const url = "categoria=placa-de-video&origem=bancada&precoMax=3000";
  const filters = readFilters(new URLSearchParams(url)).data;
  if (!filters) throw new Error("Entrada inválida");
  const entry = { origin: "bancada", category: "placa-de-video", expires: 200 };
  expect(restoreSelection(filters, JSON.stringify(entry), 100)).toEqual(entry);
  for (const raw of [
    null,
    JSON.stringify({ ...entry, mode: "invalid" }),
    JSON.stringify({ ...entry, expires: 1_800_101 }),
    "{",
    JSON.stringify({ ...entry, expires: 100 }),
    JSON.stringify({ ...entry, origin: "guiado" }),
    JSON.stringify({ ...entry, category: "cpu" }),
  ])
    expect(restoreSelection(filters, raw, 100)).toBeUndefined();
  expect(listUrl("", clearFilters(filters))).toBe(
    "/busca?categoria=placa-de-video&origem=bancada",
  );
  expect(listUrl("", clearFilters({ ...filters, origin: undefined }))).toBe(
    "/busca",
  );
});

it("inclui candidatos além da primeira página antes de priorizar compatibilidade", async () => {
  const read = createSearchQuery({
    load: async () => createCatalogSample(),
    clock: catalogClock,
  });
  const result = await read("", undefined, {
    origin: "guiado",
    facets: { categoria: ["cpu"] },
  });
  expect(result.total).toBeGreaterThan(24);
  expect(result.items).toHaveLength(result.total);
  const last = result.items.at(-1);
  const compatible = (item: { id: string }) => item.id === last?.id;
  expect(selectionPage(result, "priority", compatible).items[0]).toEqual(last);
  expect(selectionPage(result, "only", compatible)).toMatchObject({
    total: 1,
    items: [last],
  });
  expect(selectionPage(result, "all", compatible).items).toEqual(
    result.items.slice(0, 24),
  );
});
it("vincula a linha da Bancada à revisão sem publicar a montagem", () => {
  const entry = {
    origin: "bancada",
    category: "motherboard",
    expires: 200,
    revision: 4,
    draft: { revision: 4, target: "motherboard", quantity: "1" },
  };
  const filters = {
    origin: "bancada" as const,
    facets: { categoria: ["motherboard"] },
  };
  expect(restoreSelection(filters, JSON.stringify(entry), 100)).toEqual(entry);
  expect(
    restoreSelection(filters, JSON.stringify({ ...entry, revision: -1 }), 100),
  ).toBeUndefined();
});
it.each(Object.keys(positions))(
  "oferece modelos da posição %s no catálogo da Bancada",
  async (category) => {
    const read = createSearchQuery({
      load: async () => createProductCatalog(),
      clock: catalogClock,
    });
    const filters = readFilters(
      new URLSearchParams({ categoria: category, origem: "bancada" }),
    ).data;
    expect(filters?.origin).toBe("bancada");
    const result = await read("", undefined, filters);
    expect(result.items.length).toBeGreaterThan(0);
    if (category === "cooling")
      expect(result.items.some((item) => item.subcategory === "fan")).toBe(
        false,
      );
    if (category === "peripheral")
      expect(result.items.some((item) => item.category === "monitor")).toBe(
        false,
      );
  },
);

it("a origem Guiado exige a referência da aba ou um cenário explícito do laboratório", () => {
  const filters = readFilters(
    new URLSearchParams("categoria=cpu&origem=guiado"),
  ).data;
  if (!filters) throw Error("Filtros inválidos");
  const base = { origin: "guiado", category: "cpu", expires: 200 };
  const guided = {
    key: "origem",
    token: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  };
  const draft = { target: "cpu-b", quantity: "1", revision: 0 };
  const selected = { ...base, guided, draft };
  expect(restoreSelection(filters, JSON.stringify(selected), 100)).toEqual(
    selected,
  );
  for (const invalid of [
    base,
    { ...base, guided },
    { ...selected, laboratory: true },
    { ...selected, guided: { ...guided, token: "x" } },
    { ...selected, expires: 100 },
  ])
    expect(
      restoreSelection(filters, JSON.stringify(invalid), 100),
    ).toBeUndefined();
});

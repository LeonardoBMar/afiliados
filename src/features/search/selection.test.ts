import { createCatalogSample } from "../../mocks/catalog-sample";
import { catalogClock } from "../../mocks/catalog-clock";
import { createSearchQuery } from "./queries";
import { expect, it } from "vitest";
import { readFilters, listUrl } from "./navigation";
import { selectionPage, restoreSelection, clearFilters } from "./selection";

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

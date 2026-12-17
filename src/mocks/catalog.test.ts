import { expect, it } from "vitest";
import { createCatalog, createDetailedCompositionCatalog } from "./catalog";

it("preserva os cenários e ordem dos modelos e ofertas do catálogo", () => {
  expect(createCatalog("full").configurations.map(({ id }) => id)).toEqual([
    "torre-a",
    "torre-b",
    "torre-c",
  ]);
  expect(createCatalog("single").configurations.map(({ id }) => id)).toEqual([
    "torre-a",
  ]);
  expect(createCatalog("empty").configurations).toEqual([]);
  expect(createCatalog("full").offers[0]).toMatchObject({
    modelId: "cpu",
    quantity: 1,
    pixCents: 102000,
  });
});

it("mantém a composição detalhada e ofertas de preços extremos válidas pelo schema", () => {
  const catalog = createDetailedCompositionCatalog();
  expect(catalog.configurations[0]?.items.slice(-2)).toEqual([
    { modelId: "memory-kit", quantity: 1 },
    { modelId: "cooling", quantity: 1 },
  ]);
  expect(
    catalog.offers.find(({ modelId }) => modelId === "cpu-b")?.pixCents,
  ).toBe(1234567890012);
});

it("a torre detalhada separa o cooler e não reaproveita a medição anterior", () => {
  const { configurations, models } = createDetailedCompositionCatalog();
  expect(configurations.map((t) => t.id)).toEqual(["torre-b"]);
  expect(
    configurations[0]?.profiles.every(
      (p) => !("benchmark" in p) || p.benchmark === undefined,
    ),
  ).toBe(true);
  expect(models.find((m) => m.id === "cpu-b")?.included).toEqual([]);
  expect(models.find((m) => m.id === "memory-kit")?.unitsPerKit).toBe(2);
});

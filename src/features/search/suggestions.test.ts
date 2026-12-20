import { expect, it } from "vitest";
import { createProductCatalog } from "../../mocks/products";
import { catalogClock } from "../../mocks/catalog";
import { createSuggestionQuery } from "./suggestions";

it("agrupa prefixos, respeita o modelo exato e omite preços expirados", async () => {
  const data = createProductCatalog();
  const source = { load: async () => data, clock: catalogClock };
  const suggest = createSuggestionQuery(source);
  expect(await suggest("mo")).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ kind: "category", label: "Mouse" }),
      expect.objectContaining({
        kind: "product",
        id: "vector-m2",
        pixCents: 24990,
      }),
    ]),
  );
  expect(await suggest("nv")).toContainEqual(
    expect.objectContaining({ kind: "brand", label: "NVIDIA" }),
  );
  expect(await suggest("va")).toContainEqual(
    expect.objectContaining({ kind: "game", label: "Valorant" }),
  );
  expect((await suggest("RTX4060"))[0]?.id).toBe("gpu-4060");
  const later = createSuggestionQuery({
    ...source,
    clock: () => new Date("2027-01-01T00:00:00Z"),
  });
  expect(
    (await later("mouse")).find((item) => item.id === "vector-m2")?.pixCents,
  ).toBeUndefined();
});
it("mostra o PIX da loja na sugestão e respeita o teto aplicado", async () => {
  const suggest = createSuggestionQuery({
    clock: catalogClock,
    load: async () => createProductCatalog(),
  });
  const selected = { stores: ["loja-b"] };
  expect((await suggest("RTX4060", selected))[0]).toMatchObject({
    pixCents: 189900,
  });
  expect(
    await suggest("RTX4060", { ...selected, maxPriceCents: 185000 }),
  ).toEqual([]);
});

import { expect, it } from "vitest";
import { createCatalogSample } from "./catalog-sample";
import { catalogClock } from "./catalog";
import { sliceCatalog } from "../features/catalog/slices";
import { createRecommendationQuery } from "../features/recommendations/queries";

it("gera 200 modelos e 1.000 ofertas independentes com a mesma recomendação após o recorte", async () => {
  const catalog = createCatalogSample();
  expect(catalog.models).toHaveLength(200);
  expect(catalog.offers).toHaveLength(1000);
  expect(catalog).toEqual(createCatalogSample());
  const input = {
    game: "cs2",
    priority: "fluidez",
    resolution: "1080p",
    budgetCents: 500000,
  };
  const reference = await createRecommendationQuery(
    async () => catalog,
    catalogClock,
  )(input);
  expect(reference).toMatchObject({
    configuration: { id: "torre-b", revision: 1, totalCents: 462000 },
  });
  const query = createRecommendationQuery(
    async (scope) => sliceCatalog(catalog, scope),
    catalogClock,
  );
  expect(await query(input)).toEqual(reference);
});

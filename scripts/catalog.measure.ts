import { cpus, arch, release, platform } from "node:os";
import { performance } from "node:perf_hooks";
import { it } from "vitest";
import { createCatalogSample } from "../src/mocks/catalog-sample";
import { catalogClock, referenceTime } from "../src/mocks/catalog-clock";
import { createDetailSlice } from "../src/mocks/product-detail";
import { createProductDetailQuery } from "../src/features/catalog/product-detail";
import {
  detailRequestSchema,
  sliceCatalog,
  profileRequest,
} from "../src/features/catalog/slices";
import { createRecommendationQuery } from "../src/features/recommendations/queries";
import { createSearchQuery } from "../src/features/search/queries";
import { createSuggestionQuery } from "../src/features/search/suggestions";
import { measureAgainstBaseline } from "./measurements";

const input = {
  game: "cs2",
  priority: "fluidez",
  resolution: "1080p",
  budgetCents: 500000,
} as const;
const warmup = 20;
const runs = 100;

type Read = ReturnType<typeof createRecommendationQuery>;
function verify(result: Awaited<ReturnType<Read>>) {
  if (
    result.status !== "recommended" ||
    result.configuration.id !== "torre-b" ||
    result.configuration.revision !== 1 ||
    result.configuration.totalCents !== 462000
  )
    throw new Error("Recomendação divergente");
}

async function measure<T>(read: () => Promise<T>, check: (value: T) => void) {
  const times: number[] = [];
  let errors = 0;
  for (let i = -warmup; i < runs; i++) {
    const start = performance.now();
    try {
      const result = await read();
      const duration = performance.now() - start;
      check(result);
      if (i >= 0) times.push(duration);
    } catch (error: unknown) {
      if (i < 0) throw error;
      if (errors === 0) console.error(error);
      errors++;
    }
  }
  times.sort((a, b) => a - b);
  const p95 = times[Math.ceil(times.length * 0.95) - 1];
  return { p95: p95 ?? Infinity, errors };
}

it("mede a leitura simulada pela consulta de recomendação", async () => {
  const catalog = createCatalogSample();
  const sample = sliceCatalog(catalog, profileRequest(input));
  console.log({
    node: process.version,
    platform: platform(),
    release: release(),
    arch: arch(),
    cpu: cpus()[0]?.model,
    referenceTime,
    input,
    warmup,
    runs,
  });
  for (const mode of ["full", "profile"] as const) {
    const data = mode === "full" ? catalog : sample;
    const read = createRecommendationQuery(
      async (scope) =>
        mode === "full" ? catalog : sliceCatalog(catalog, scope),
      catalogClock,
    );
    const { p95, errors } = await measure(() => read(input), verify);
    console.log({
      mode,
      models: data.models.length,
      offers: data.offers.length,
      p95Ms: p95?.toFixed(3),
      errors,
    });
    if (errors) throw new Error("Falha na leitura da amostra");
  }
}, 60000);

it("mede as sugestões após o envio da consulta", async () => {
  const catalog = createCatalogSample();
  const suggest = createSuggestionQuery({
    load: async () => catalog,
    clock: catalogClock,
  });
  const baseline = { p95: 15.438, errors: 0 };
  const query = "ssd 1 tera";
  const attempts = await measureAgainstBaseline(
    () =>
      measure(
        () => suggest(query),
        (items) => {
          if (
            items.length !== 8 ||
            items.some(
              (item) =>
                item.kind !== "product" || !item.id.startsWith("storage"),
            )
          )
            throw new Error("Sugestões divergentes");
        },
      ),
    baseline,
  );
  console.log({ query, warmup, runs, baseline, attempts });
  const last = attempts.at(-1);
  if (!last || last.p95 > 300 || last.errors)
    throw new Error("Sugestões fora da meta");
}, 60000);
it("mede a busca filtrada com ordenação e paginação na amostra do catálogo", async () => {
  const catalog = createCatalogSample();
  const read = createSearchQuery({
    load: async () => catalog,
    clock: catalogClock,
  });
  const filters = {
    facets: { tipo: ["component"] },
    stores: ["sample-1", "sample-2"],
    minPriceCents: 100,
    maxPriceCents: 500000,
    order: "price-asc",
    page: 2,
  };
  const baseline = { p95: 8.595, errors: 0 };
  const attempts = await measureAgainstBaseline(
    () =>
      measure(
        () => read("", undefined, filters),
        (result) => {
          if (
            result.items.length !== 24 ||
            result.items.some(
              (i) => !i.pixCents || i.store !== "Loja simulada 2",
            )
          )
            throw Error("Página comercial divergente");
        },
      ),
    baseline,
  );
  console.log({ filters, warmup, runs, baseline, attempts });
  const last = attempts.at(-1);
  if (!last || last.p95 > 600 || last.errors)
    throw Error("Busca filtrada fora da meta");
}, 60000);

it("mede o detalhe do SSD de 2 TB com a fonte de desenvolvimento", async () => {
  const modelId = "storage-2";
  const read = createProductDetailQuery({
    load: async (request) =>
      createDetailSlice(detailRequestSchema.parse(request)),
    clock: catalogClock,
  });
  const { p95, errors } = await measure(
    () => read({ modelId }),
    (result) => {
      if (
        result.status !== "available" ||
        result.model.id !== modelId ||
        result.offers[0]?.offer.id !== "nova-2" ||
        !result.variants.some((variant) => variant.id === "storage")
      )
        throw new Error("Detalhe divergente");
    },
  );
  console.log({ modelId, warmup, runs, p95, errors });
  if (errors) throw new Error("Falha na consulta de detalhe");
}, 60_000);

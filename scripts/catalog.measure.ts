import { cpus, arch, release, platform } from "node:os";
import { performance } from "node:perf_hooks";
import { it } from "vitest";
import { createCatalogSample } from "../src/mocks/catalog-sample";
import { catalogClock, referenceTime } from "../src/mocks/catalog-clock";
import { sliceCatalog, profileRequest } from "../src/features/catalog/slices";
import { createRecommendationQuery } from "../src/features/recommendations/queries";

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

async function measure(read: Read) {
  const times: number[] = [];
  let errors = 0;
  for (let i = -warmup; i < runs; i++) {
    const start = performance.now();
    try {
      const result = await read(input);
      const duration = performance.now() - start;
      verify(result);
      if (i >= 0) times.push(duration);
    } catch (error: unknown) {
      if (i < 0) throw error;
      if (errors === 0) console.error(error);
      errors++;
    }
  }
  times.sort((a, b) => a - b);
  const p95 = times[Math.ceil(times.length * 0.95) - 1];
  return { p95, errors };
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
    const { p95, errors } = await measure(read);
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

import "server-only";
import { setTimeout as delay } from "node:timers/promises";
import { buildDetailSchema } from "@/features/catalog/detail-scenario";
import { productThumbnail } from "@/features/catalog/products";
import {
  detailRequestSchema,
  modelsRequestSchema,
  productRequestSchema,
  recordsForModels,
  searchRequestSchema,
  sliceCatalog,
  towerRequestSchema,
} from "@/features/catalog/slices";
import { matchingIds, publishedBrands } from "@/features/search/queries";
import { suggestionExpansion } from "@/features/search/suggestions";
import { isDevelopment } from "@/lib/env/server";
import { catalogClock, guidedDemoClock } from "@/mocks/catalog-clock";
import { desktopImportSnapshot } from "./desktop-import";
import type { CatalogSource } from "@/features/catalog/read";
import type { BuildOrigin } from "@/features/catalog/recommendation-reference";
import type { Configuration } from "@/features/catalog/schemas";
import type { GuidedDemoScenario } from "@/features/guided-setup/schemas";
import type {
  RadarPhase,
  RadarScenario,
} from "@/features/radar/preview-scenarios";
import type { RadarCatalog } from "@/features/radar/schemas";
import type { Scenario } from "@/features/recommendations/preview-scenarios";
import type { ShowcaseScenario } from "@/features/showcase/preview-scenarios";
import type { DetailScenario } from "@/mocks/product-detail";

type GuidedContext = { journey: "guided"; scenario: GuidedDemoScenario } & (
  | { stage: "initial"; signal: AbortSignal; readNumber: number }
  | { stage: "exit" }
);
type CatalogContext =
  | {
      journey: "detail";
      scenario?: DetailScenario;
      includeMarketplace?: boolean;
    }
  | { journey: "search"; scenario?: "comparacao" }
  | { journey: "build"; detail?: unknown }
  | { journey: "showcase"; scenario: ShowcaseScenario; retry: boolean }
  | { journey: "recommendation"; scenario: Scenario }
  | {
      journey: "radar";
      scenario: RadarScenario;
      phase: RadarPhase;
      highlightIds: (catalog: RadarCatalog, now: number) => ReadonlySet<string>;
    }
  | GuidedContext;

export type CatalogProvider = (context: CatalogContext) => CatalogSource;

function showcaseScenario(scenario: ShowcaseScenario, retry: boolean) {
  return scenario === "failure" && retry ? "full-showcase" : scenario;
}

function serviceUnavailable(context: GuidedContext) {
  const { scenario } = context;
  if (context.stage === "exit") return scenario === "reconfirmation-failure";
  return (
    scenario === "servico-indisponivel" ||
    (scenario === "falha-transitoria" && context.readNumber === 1) ||
    (scenario === "recuperacao-manual" && context.readNumber <= 2)
  );
}

async function loadGuided(context: GuidedContext) {
  const { scenario } = context;
  // O cenário de falha devolve uma resposta inválida do catálogo.
  if (scenario === "failure") return null;

  const { stage } = context;
  if (serviceUnavailable(context))
    throw new Error("Serviço indisponível na simulação.");
  if (stage === "initial" && context.readNumber === 1) {
    const { signal } = context;
    if (scenario === "demora") await delay(4000, undefined, { signal });
    if (scenario === "timeout") {
      await delay(10_000, undefined, { signal });
      throw new Error("Tempo excedido na simulação.");
    }
  }
  const { createGuidedDemoCatalog } =
    await import("../../mocks/guided-reconfirmation");
  return createGuidedDemoCatalog(scenario, stage);
}

async function loadTowers(
  context: Exclude<
    CatalogContext,
    { journey: "radar" | "build" | "search" | "detail" }
  >,
) {
  const { journey, scenario } = context;
  if (journey === "guided") return loadGuided(context);
  if (journey === "showcase") {
    if (scenario === "slow-response") await delay(2500);
    const { createShowcaseCatalog } = await import("../../mocks/showcase");
    return createShowcaseCatalog(showcaseScenario(scenario, context.retry));
  }
  const { createMockRecommendationCatalog } =
    await import("../../mocks/recommendations");
  return createMockRecommendationCatalog(scenario);
}

let prepared: ReturnType<typeof loadProducts> | undefined;
let comparisonCatalog: ReturnType<typeof loadProducts> | undefined;
async function loadSearch(input: unknown, scenario?: "comparacao") {
  const { query, suggestions, preview } = searchRequestSchema.parse(input);
  const catalog =
    scenario === "comparacao" || preview
      ? await (comparisonCatalog ??= loadProducts(true))
      : await (prepared ??= loadProducts());
  const { ids, towers } = preview
    ? {
        ids: new Set(preview.revisao ? [] : [preview.item]),
        towers: catalog.configurations.filter(
          (t) =>
            t.id === preview.item &&
            t.revision === Number(preview.revisao) &&
            t.status === "published",
        ),
      }
    : searchCandidates(catalog, query, suggestions);
  for (const t of towers) for (const item of t.items) ids.add(item.modelId);
  return structuredClone({
    ...recordsForModels(catalog, ids),
    ...desktopRecords(catalog, ids),
    configurations: towers,
    brands: publishedBrands(catalog.models),
    storeOptions: catalog.stores.map(({ id, name }) => ({ id, name })),
  });
}
function desktopRecords(
  catalog: Awaited<ReturnType<typeof loadProducts>>,
  ids: ReadonlySet<string>,
) {
  const desktops = catalog.desktops.filter(({ revision }) =>
    ids.has(revision.desktopId),
  );
  const components = new Set<string>();
  for (const { revision, conditions } of desktops) {
    for (const item of revision.composition.items) components.add(item.modelId);
    for (const part of conditions.flatMap(({ bundle }) =>
      Object.values(bundle),
    )) {
      if (part.status === "included" && part.modelId)
        components.add(part.modelId);
    }
  }
  return {
    desktops,
    desktopModels: catalog.models.filter(
      ({ id }) => components.has(id) && !ids.has(id),
    ),
  };
}
function searchCandidates(
  catalog: Awaited<ReturnType<typeof loadProducts>>,
  query: string,
  suggestions: boolean,
) {
  const exact = matchingIds(catalog, query);
  if (!suggestions || exact.ids.size || exact.towers.length) return exact;
  const expansion = suggestionExpansion(query, catalog);
  return expansion ? matchingIds(catalog, expansion) : exact;
}

export async function guidedDesktopCatalog(scenario?: GuidedDemoScenario) {
  if (!isDevelopment)
    throw new Error("Simulações disponíveis apenas em desenvolvimento.");
  const { createSearchCatalog } = await import("../../mocks/products");
  const snapshot = createSearchCatalog();
  if (scenario === "comparar-compras") {
    const offer = snapshot.offers.find((item) => item.modelId === "atlas-g");
    if (offer) offer.pixCents = 449_000;
  }
  return snapshot;
}

export async function loadDesktopImport(
  origin: BuildOrigin,
  scenario?: GuidedDemoScenario,
) {
  if (!isDevelopment || origin.kind !== "desktop") return;
  return desktopImportSnapshot(
    await guidedDesktopCatalog(scenario),
    origin,
    catalogClock().getTime(),
  );
}

async function loadProducts(comparison = false) {
  if (comparison) {
    const { createComparisonCatalog } =
      await import("../../mocks/desktop-comparison");
    return createComparisonCatalog();
  }
  const { createMultiSellerCatalog } =
    await import("../../mocks/desktop-offers");
  return createMultiSellerCatalog();
}

async function loadBuild(input: unknown, detail?: unknown) {
  const { modelIds, origin } = modelsRequestSchema.parse(input);
  const ids = new Set(modelIds);
  const { createBuildCatalog } = await import("../../mocks/product-detail");
  const catalog = createBuildCatalog(
    modelIds,
    buildDetailSchema.safeParse(detail).data,
  );
  const slice = recordsForModels(catalog, ids);
  return {
    ...slice,
    ...(await buildOrigin(origin, catalog.configurations)),
    configurations: catalog.configurations.filter(
      (tower) =>
        tower.status === "published" &&
        tower.items.every((part) => ids.has(part.modelId)),
    ),
    models: slice.models
      .filter((model) => !("kind" in model && model.kind === "desktop"))
      .map((model) => {
        const category = "role" in model ? model.role : model.category;
        return {
          id: model.id,
          name: model.name,
          status: model.status,
          thumbnail: productThumbnail(category),
          ...("role" in model
            ? {
                kind: "component",
                role: model.role,
                included: model.included,
                unitsPerKit: model.unitsPerKit,
                hardwareRevision: model.hardwareRevision,
                subcategory:
                  model.role === "cooling" ? model.subcategory : undefined,
              }
            : {
                kind: model.kind,
                ...(model.kind === "peripheral"
                  ? { category: model.category }
                  : {}),
              }),
        };
      }),
  };
}

export function developmentCatalog(context: CatalogContext): CatalogSource {
  if (!isDevelopment)
    throw new Error("Simulações disponíveis apenas em desenvolvimento.");

  if (context.journey === "detail")
    return {
      clock: catalogClock,
      async load(input) {
        const request = detailRequestSchema.parse(input);
        const { createDetailSlice } =
          await import("../../mocks/product-detail");
        return createDetailSlice(
          request,
          context.scenario,
          context.includeMarketplace,
        );
      },
    };
  if (context.journey === "search")
    return {
      clock: catalogClock,
      load(input) {
        return loadSearch(input, context.scenario);
      },
    };
  if (context.journey === "build")
    return {
      clock: catalogClock,
      load(input) {
        return loadBuild(input, context.detail);
      },
    };
  function clock() {
    return context.journey === "guided"
      ? guidedDemoClock(context.scenario, context.stage)
      : catalogClock();
  }
  return {
    clock,
    async load(input) {
      if (context.journey !== "radar") {
        const request = towerRequestSchema.optional().parse(input);
        const catalog = await loadTowers(context);
        return request && catalog ? sliceCatalog(catalog, request) : catalog;
      }
      const request = productRequestSchema.optional().parse(input);
      const { scenario, phase } = context;
      if (scenario === "slow-response" && phase === "initial")
        await delay(1500);
      const { createRadarCatalog } = await import("../../mocks/radar");
      const catalog = createRadarCatalog(scenario, phase);
      if (!request || (request.kind === "page" && request.view === "all"))
        return catalog;
      const ids =
        request.kind === "model"
          ? new Set([request.modelId])
          : context.highlightIds(catalog, clock().getTime());
      return recordsForModels(catalog, ids);
    },
  };
}

export async function loadWorkbench(modelIds: string[]) {
  if (!isDevelopment)
    throw new Error("Simulações disponíveis apenas em desenvolvimento.");
  const { createWorkbenchSlice } = await import("../../mocks/product-detail");
  return createWorkbenchSlice(new Set(modelIds));
}

export async function loadPublishedConfiguration(id: string, revision: number) {
  if (!isDevelopment)
    throw new Error("Simulações disponíveis apenas em desenvolvimento.");
  const catalog = await loadProducts();
  return catalog.configurations.find(
    (tower) =>
      tower.id === id &&
      tower.revision === revision &&
      tower.status === "published",
  );
}

async function buildOrigin(
  origin: ReturnType<typeof modelsRequestSchema.parse>["origin"],
  configurations: Configuration[],
) {
  const desktop =
    origin?.kind === "desktop" ? await loadDesktopImport(origin) : undefined;
  return {
    desktopOrigin: desktop
      ? {
          name: desktop.name,
          slug: desktop.slug,
          priceCents: desktop.priceCents,
        }
      : undefined,
    originalItems:
      origin?.kind === "desktop"
        ? desktop?.items.map(({ modelId, quantity }) => ({ modelId, quantity }))
        : origin &&
          configurations.find(
            (t) =>
              t.id === origin.id &&
              t.revision === origin.revision &&
              t.status === "published",
          )?.items,
  };
}

import "server-only";
import type { RadarCatalog } from "@/features/radar/schemas";

import { setTimeout as delay } from "node:timers/promises";
import {
  modelsRequestSchema,
  productRequestSchema,
  recordsForModels,
  towerRequestSchema,
  sliceCatalog,
} from "@/features/catalog/slices";
import type { CatalogSource } from "@/features/catalog/read";
import type { GuidedDemoScenario } from "@/features/guided-setup/schemas";
import type {
  RadarScenario,
  RadarPhase,
} from "@/features/radar/preview-scenarios";
import type { Scenario } from "@/features/recommendations/preview-scenarios";
import type { ShowcaseScenario } from "@/features/showcase/preview-scenarios";
import { isDevelopment } from "@/lib/env/server";
import { catalogClock, guidedDemoClock } from "../../mocks/catalog-clock";

type GuidedContext = { journey: "guided"; scenario: GuidedDemoScenario } & (
  | { stage: "initial"; signal: AbortSignal; readNumber: number }
  | { stage: "exit" }
);
type CatalogContext =
  | { journey: "build" }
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
  context: Exclude<CatalogContext, { journey: "radar" | "build" }>,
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

async function loadBuild(input: unknown) {
  const { modelIds } = modelsRequestSchema.parse(input);
  const { createCatalog } = await import("../../mocks/catalog");
  const { createRadarCatalog } = await import("../../mocks/radar");
  const catalog = createCatalog();
  const ids = new Set(modelIds);
  const parts = recordsForModels(catalog, ids);
  for (const model of parts.models) ids.delete(model.id);
  const products = recordsForModels(
    createRadarCatalog("full-radar", "initial", catalog),
    ids,
  );
  return {
    configurations: catalog.configurations.filter(
      (tower) =>
        tower.status === "published" &&
        tower.items.every((part) => modelIds.includes(part.modelId)),
    ),
    models: [
      ...parts.models.map((model) => ({
        id: model.id,
        name: model.name,
        kind: "component",
        status: model.status,
        role: model.role,
        included: model.included,
        subcategory: model.role === "cooling" ? model.subcategory : undefined,
        thumbnail:
          model.role === "graphics" || model.role === "storage"
            ? `/radar/${model.role}.webp`
            : undefined,
      })),
      ...products.models.map(({ id, name, kind, category, illustration }) => ({
        id,
        name,
        kind,
        status: "published",
        thumbnail: illustration ? `/radar/${illustration}.webp` : undefined,
        ...(kind === "component" ? { role: category } : {}),
      })),
    ],
    offers: [
      ...parts.offers,
      ...products.offers.map((entry) => {
        const offer = { ...entry };
        delete offer.reference;
        return offer;
      }),
    ],
    stores: [...parts.stores, ...products.stores],
  };
}

export const developmentCatalog: CatalogProvider = (context) => {
  if (!isDevelopment)
    throw new Error("Simulações disponíveis apenas em desenvolvimento.");

  if (context.journey === "build")
    return { clock: catalogClock, load: loadBuild };
  const clock = () =>
    context.journey === "guided"
      ? guidedDemoClock(context.scenario, context.stage)
      : catalogClock();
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
};

import "server-only";

import { setTimeout as delay } from "node:timers/promises";
import type { CatalogSource } from "@/features/catalog/read";
import type { GuidedDemoScenario } from "@/features/guided-setup/schemas";
import type { RadarScenario } from "@/features/radar/preview-scenarios";
import type { Scenario } from "@/features/recommendations/preview-scenarios";
import type { ShowcaseScenario } from "@/features/showcase/preview-scenarios";
import { isDevelopment } from "@/lib/env/server";
import { catalogClock, guidedDemoClock } from "../../mocks/catalog-clock";

type GuidedContext = { journey: "guided"; scenario: GuidedDemoScenario } & (
  | { stage: "initial"; signal: AbortSignal; readNumber: number }
  | { stage: "exit" }
);
type CatalogContext =
  | { journey: "showcase"; scenario: ShowcaseScenario; retry: boolean }
  | { journey: "recommendation"; scenario: Scenario }
  | {
      journey: "radar";
      scenario: RadarScenario;
      phase: "initial" | "retry" | "verify";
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

export const developmentCatalog: CatalogProvider = (context) => {
  if (!isDevelopment)
    throw new Error("Simulações disponíveis apenas em desenvolvimento.");

  return {
    async load() {
      const { journey, scenario } = context;
      if (journey === "radar") {
        if (scenario === "slow-response" && context.phase === "initial")
          await delay(1500);
        const { createRadarCatalog } = await import("../../mocks/radar");
        return createRadarCatalog(scenario, context.phase);
      }
      if (journey === "showcase") {
        if (scenario === "slow-response") await delay(2500);
        const { createShowcaseCatalog } = await import("../../mocks/showcase");
        return createShowcaseCatalog(showcaseScenario(scenario, context.retry));
      }
      if (journey === "recommendation") {
        const { createMockRecommendationCatalog } =
          await import("../../mocks/recommendations");
        return createMockRecommendationCatalog(scenario);
      }

      return loadGuided(context);
    },
    clock: () =>
      context.journey === "guided"
        ? guidedDemoClock(context.scenario, context.stage)
        : catalogClock(),
  };
};

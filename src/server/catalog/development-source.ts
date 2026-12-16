import "server-only";

import { setTimeout as delay } from "node:timers/promises";
import type { CatalogSource } from "@/features/catalog/read";
import type { GuidedDemoScenario } from "@/features/guided-setup/schemas";
import type { Scenario } from "@/features/recommendations/preview-scenarios";
import type { ShowcaseScenario } from "@/features/showcase/preview-scenarios";
import { isDevelopment } from "@/lib/env/server";
import { catalogClock, guidedDemoClock } from "../../mocks/catalog-clock";

type CatalogContext =
  | { journey: "showcase"; scenario: ShowcaseScenario; retry: boolean }
  | { journey: "recommendation"; scenario: Scenario }
  | {
      journey: "guided";
      scenario: GuidedDemoScenario;
      stage: "initial";
      signal: AbortSignal;
      readNumber: number;
    }
  | { journey: "guided"; scenario: GuidedDemoScenario; stage: "exit" };

export type CatalogProvider = (context: CatalogContext) => CatalogSource;

export const developmentCatalog: CatalogProvider = (context) => {
  if (!isDevelopment)
    throw new Error("Simulações disponíveis apenas em desenvolvimento.");

  return {
    async load() {
      const { journey, scenario } = context;
      if (journey === "showcase") {
        if (scenario === "slow-response") await delay(2500);
        const { createShowcaseCatalog } = await import("../../mocks/showcase");
        return createShowcaseCatalog(
          scenario === "failure" && context.retry ? "full-showcase" : scenario,
        );
      }
      if (journey === "recommendation") {
        const { createMockRecommendationCatalog } =
          await import("../../mocks/recommendations");
        return createMockRecommendationCatalog(scenario);
      }

      // O cenário de falha devolve uma resposta inválida do catálogo.
      if (scenario === "failure") return null;

      const { stage } = context;
      if (stage === "initial") {
        const { readNumber, signal } = context;
        if (
          scenario === "servico-indisponivel" ||
          (scenario === "falha-transitoria" && readNumber === 1) ||
          (scenario === "recuperacao-manual" && readNumber <= 2)
        )
          throw new Error("Serviço indisponível na simulação.");
        if (readNumber === 1) {
          if (scenario === "demora") await delay(4000, undefined, { signal });
          if (scenario === "timeout") {
            await delay(10_000, undefined, { signal });
            throw new Error("Tempo excedido na simulação.");
          }
        }
      } else if (scenario === "reconfirmation-failure") {
        throw new Error("Serviço indisponível na simulação.");
      }

      const { createGuidedDemoCatalog } =
        await import("../../mocks/guided-reconfirmation");
      return createGuidedDemoCatalog(scenario, stage);
    },
    clock: () =>
      context.journey === "guided"
        ? guidedDemoClock(context.scenario, context.stage)
        : catalogClock(),
  };
};

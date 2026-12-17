import { describe, expect, it } from "vitest";

import { createShowcaseCatalog } from "./showcase";
import { createMockRecommendationCatalog } from "./recommendations";

describe("catálogo simulado de recomendações", () => {
  it("usa a mesma torre única da vitrine em uma simulação independente", () => {
    const showcase = createShowcaseCatalog("single-build");
    const guided = createMockRecommendationCatalog("single-build");
    expect(guided.configurations).toHaveLength(1);
    expect(guided).toEqual(showcase);
    expect(guided.configurations[0]).not.toBe(showcase.configurations[0]);
  });

  it.each([
    ["torre-a-sem-estoque", ["oferta-cpu", "alternativa"]],
    ["out-of-stock", ["oferta-memory"]],
  ] as const)(
    "limita a falta de estoque ao cenário %s",
    (scenario, offerIds) => {
      const { offers } = createMockRecommendationCatalog(scenario);

      expect(
        offers.filter(({ inStock }) => !inStock).map(({ id }) => id),
      ).toEqual(offerIds);
    },
  );

  it("distingue medição sem métrica, medição completa e avaliação sem medição", () => {
    const { configurations } = createMockRecommendationCatalog("evidencias");
    const [towerA, towerB, towerC] = ["torre-a", "torre-b", "torre-c"].map(
      (id) =>
        configurations
          .find((tower) => tower.id === id)
          ?.profiles.find(
            (profile) =>
              profile.purpose !== "study-work" &&
              profile.game === "cs2" &&
              profile.priority === "fluidez",
          ),
    );

    expect(towerA).toMatchObject({ benchmark: { fps: 140 } });
    expect(towerA).not.toHaveProperty("benchmark.metric");
    expect(towerB).toMatchObject({
      benchmark: { fps: 140, metric: "average-fps" },
    });
    expect(towerC?.rationale).toBeTruthy();
    expect(towerC).not.toHaveProperty("benchmark");
  });

  it("preserva o catálogo padrão antes e depois de gerar outros cenários", () => {
    const previous = createMockRecommendationCatalog();

    createMockRecommendationCatalog("evidencias");
    createMockRecommendationCatalog("torre-a-sem-estoque");
    createMockRecommendationCatalog("withdrawn");

    const fresh = createMockRecommendationCatalog("available");
    expect(fresh).toStrictEqual(previous);
    expect(fresh.offers.every(({ inStock }) => inStock)).toBe(true);
    expect(fresh.configurations.map(({ status }) => status)).toEqual([
      "published",
      "published",
      "published",
    ]);
    expect(fresh.configurations[0]?.profiles[0]).toMatchObject({
      benchmark: { fps: 100, metric: "average-fps" },
    });
  });
});

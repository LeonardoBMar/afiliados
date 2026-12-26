import { describe, expect, it } from "vitest";
import { isGamingProfile } from "./catalog";
import { createShowcaseCatalog } from "./showcase";

describe("catálogo simulado da vitrine", () => {
  it("mantém os FPS e a ordem editorial das duas primeiras torres quando só falta a metodologia da medição", () => {
    const catalog = createShowcaseCatalog("unknown-methodology");
    const full = createShowcaseCatalog("full-showcase");

    expect(catalog.configurations.map(({ id }) => id)).toEqual([
      "torre-a",
      "torre-b",
    ]);
    expect(catalog.offers).toStrictEqual(full.offers);
    for (const [index, tower] of catalog.configurations.entries()) {
      const games = tower.profiles.filter(isGamingProfile);
      expect(games).toHaveLength(4);
      for (const profile of games) {
        expect(profile).toMatchObject({
          rank: index === 0 ? 2 : 1,
          methodology: expect.any(String),
          benchmark: { fps: index === 0 ? 100 : 140 },
        });
        expect(profile.benchmark).not.toHaveProperty("methodology");
      }
    }
  });

  it.each(["single-build", "over-budget"] as const)(
    "%s conserva a avaliação dos quatro perfis da torre A sem apresentar FPS",
    (scenario) => {
      const { configurations } = createShowcaseCatalog(scenario);
      expect(configurations.map(({ id }) => id)).toEqual(["torre-a"]);
      const profiles = configurations.flatMap(({ profiles }) =>
        profiles.filter(isGamingProfile),
      );
      expect(profiles).toHaveLength(4);
      for (const profile of profiles) {
        expect(profile).toMatchObject({
          rank: 1,
          rationale: expect.any(String),
          methodology: expect.any(String),
        });
        expect(profile).not.toHaveProperty("benchmark");
      }
    },
  );

  it.each([
    ["expired", { checkedAt: "2026-12-12T15:00:00.000Z" }],
    ["unavailable", { inStock: false }],
  ] as const)(
    "%s altera somente a condição indicada da oferta de memória",
    (scenario, change) => {
      const full = createShowcaseCatalog("full-showcase");
      const affected = createShowcaseCatalog(scenario);
      const memory = full.offers.find(({ id }) => id === "oferta-memory");
      expect(memory).toMatchObject({
        inStock: true,
        checkedAt: "2026-12-13T14:00:00Z",
      });
      expect(affected).toStrictEqual({
        ...full,
        offers: full.offers.map((offer) =>
          offer === memory ? { ...offer, ...change } : offer,
        ),
      });
    },
  );

  it.each(["full-showcase", "missing-image", "slow-response"] as const)(
    "%s preserva o catálogo completo com as medições originais",
    (scenario) => {
      const { configurations, offers } = createShowcaseCatalog(scenario);
      expect(offers).toHaveLength(11);
      expect(offers.find(({ id }) => id === "oferta-memory")).toMatchObject({
        inStock: true,
        checkedAt: "2026-12-13T14:00:00Z",
      });
      expect(configurations.map((tower) => tower.id)).toEqual([
        "torre-a",
        "torre-b",
        "torre-c",
      ]);
      for (const [index, tower] of configurations.entries()) {
        const games = tower.profiles.filter(isGamingProfile);
        expect(games).toHaveLength(4);
        for (const profile of games) {
          expect(profile.benchmark).toMatchObject({
            fps: [100, 140, 180][index],
            methodology: expect.any(String),
          });
        }
      }
    },
  );

  it("duas torres usam o ranking próprio e mantêm ambas as medições", () => {
    const { configurations, offers } = createShowcaseCatalog("two-builds");
    expect(offers).toHaveLength(9);
    expect(
      configurations.map(({ id, profiles }) => {
        const game = profiles.find(isGamingProfile);
        return [id, game?.rank, game?.benchmark?.fps];
      }),
    ).toEqual([
      ["torre-a", 1, 100],
      ["torre-b", 2, 140],
    ]);
  });

  it("devolve as quatro coleções vazias em empty", () => {
    expect(createShowcaseCatalog("empty")).toStrictEqual({
      configurations: [],
      models: [],
      offers: [],
      stores: [],
    });
  });

  it("propaga a falha de leitura em failure", () => {
    expect(() => createShowcaseCatalog("failure")).toThrow(
      "Falha simulada na leitura do catálogo",
    );
  });

  it("isola ofertas e perfis entre leituras da mesma vitrine", () => {
    const first = createShowcaseCatalog("full-showcase");
    first.offers.length = 0;
    for (const tower of first.configurations) tower.profiles.length = 0;
    const second = createShowcaseCatalog("full-showcase");
    expect(second.offers).toHaveLength(11);
    expect(second.configurations.map((tower) => tower.profiles.length)).toEqual(
      [5, 5, 4],
    );
  });

  it("aplica código contínuo longo no cenário long-title preservando as ofertas", () => {
    const catalog = createShowcaseCatalog("long-title");
    expect(catalog.configurations.map((tower) => tower.name)).toEqual([
      "RX8900XTREMEOCEDITIONDUALFAN40960",
      "RX8900XTREMEOCEDITIONDUALFAN40960",
      "RX8900XTREMEOCEDITIONDUALFAN40960",
    ]);
    expect(catalog.offers).toHaveLength(11);
  });
});

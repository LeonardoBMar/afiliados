import { describe, expect, it, vi } from "vitest";
import {
  catalogSchema,
  gameSchema,
  prioritySchema,
  guidedRequestSchema,
  type Catalog,
} from "../catalog/schemas";
import { createCatalog, referenceTime } from "../../mocks/catalog";
import { createMockQuery } from "../../mocks/recommendations";
import { createRecommendationQuery } from "./queries";

const input = {
  game: "cs2",
  priority: "fluidez",
  resolution: "1080p",
  budgetCents: 450000,
};
const clock = () => new Date(referenceTime);
const query = (catalog: Catalog) =>
  createRecommendationQuery(async () => catalog, clock);
function required<T>(value: T | undefined) {
  if (!value) throw new Error("Fixture incompleta");
  return value;
}

function memoryOffer(catalog: Catalog) {
  return required(catalog.offers.find((offer) => offer.modelId === "memory"));
}

describe("Modo Guiado", () => {
  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, NaN, "4500"])(
    "rejeita teto inválido %s antes de consultar",
    async (budgetCents) => {
      const load = vi.fn(async () => createCatalog("single"));
      await expect(
        createRecommendationQuery(load, clock)({ ...input, budgetCents }),
      ).rejects.toThrow();
      expect(load).not.toHaveBeenCalled();
    },
  );
  it.each([
    { game: "warzone" },
    { resolution: "1440p" },
    { priority: "custo" },
    { admin: true },
  ])("rejeita perfil fora do piloto", (change) => {
    expect(guidedRequestSchema.safeParse({ ...input, ...change }).success).toBe(
      false,
    );
  });
  for (const game of gameSchema.options)
    for (const priority of prioritySchema.options) {
      it(`cobre ${game} com ${priority} e cobra cada item uma vez`, async () => {
        const result = await createMockQuery()({
          ...input,
          game,
          priority,
          budgetCents: 442000,
        });
        expect(result.status).toBe("recommended");
        if (result.status !== "recommended") return;
        expect(result.configuration.profile).toMatchObject({
          game,
          priority,
          resolution: input.resolution,
        });
        expect(result.configuration.totalCents).toBe(442000);
        expect(result.configuration.items).toHaveLength(6);
        expect(result.configuration.items[0]?.model.included).toEqual([
          "graphics",
          "cooling",
        ]);
        expect(
          result.configuration.items[0]?.offers.map((o) => o.pixCents),
        ).toEqual([102000, 113000]);
        expect(result.configuration.items[0]?.offers[0]).not.toHaveProperty(
          "url",
        );
      });
    }
  it("calcula diferença de um centavo", async () => {
    expect(await createMockQuery()({ ...input, budgetCents: 441999 })).toEqual({
      status: "over-budget",
      minimumCents: 442000,
      missingCents: 1,
    });
  });
  it.each(["expired", "empty", "withdrawn", "out-of-stock"] as const)(
    "omite total parcial em %s",
    async (scenario) => {
      expect(await createMockQuery(scenario)(input)).toEqual({
        status: "unavailable",
        reason:
          scenario === "empty"
            ? "empty-catalog"
            : scenario === "withdrawn"
              ? "no-profile-evidence"
              : "no-complete-offers",
      });
    },
  );
  it("recalcula com a próxima oferta e preserva a fixture original", async () => {
    expect(await createMockQuery("price-change")(input)).toEqual({
      status: "over-budget",
      minimumCents: 453000,
      missingCents: 3000,
    });
    expect((await createMockQuery()(input)).status).toBe("recommended");
  });
  it("distingue erro de leitura de indisponibilidade", async () => {
    await expect(createMockQuery("failure")(input)).rejects.toThrow(
      "Falha simulada",
    );
  });
  it.each([
    { quantity: 1 },
    { conditional: true },
    { active: false },
    { checkedAt: "2026-12-13T15:00:01Z" },
    { modelId: "case" },
  ])("exclui oferta de memória incompatível", async (change) => {
    const catalog = createCatalog("single");
    Object.assign(memoryOffer(catalog), change);
    expect((await query(catalog)(input)).status).toBe("unavailable");
  });
  it("aceita até o último milissegundo antes de 24 horas", async () => {
    const catalog = createCatalog("single");
    memoryOffer(catalog).checkedAt = "2026-12-12T12:00:00.001-03:00";
    expect((await query(catalog)(input)).status).toBe("recommended");
  });
  it("desempata por conferência e identificador, independentemente da comissão", async () => {
    const catalog = createCatalog("single");
    const alternative = required(
      catalog.offers.find((o) => o.id === "alternativa"),
    );
    alternative.pixCents = 102000;
    async function first() {
      const result = await query(catalog)(input);
      return (
        result.status === "recommended" &&
        result.configuration.items[0]?.offers[0]?.id
      );
    }
    expect(await first()).toBe("alternativa");
    alternative.checkedAt = "2026-12-13T13:59:59Z";
    expect(await first()).toBe("oferta-cpu");
  });
  it("desempata pelo ID no teto de R$ 4.500,50 e rejeita ambas um centavo abaixo", async () => {
    const catalog = createCatalog("single");
    const first = required(catalog.configurations[0]);
    first.revision = 2;
    catalog.configurations.unshift({ ...first, id: "torre-b", revision: 1 });
    memoryOffer(catalog).pixCents = 64050;

    const recommend = query(catalog);
    expect(await recommend({ ...input, budgetCents: 450050 })).toMatchObject({
      status: "recommended",
      configuration: { id: "torre-a", totalCents: 450050 },
    });
    expect(await recommend({ ...input, budgetCents: 450049 })).toEqual({
      status: "over-budget",
      minimumCents: 450050,
      missingCents: 1,
    });
  });
  it("respeita preferência, teto, preço e ID permanente da torre", async () => {
    const catalog = createCatalog("single");
    const tower = required(catalog.configurations[0]);
    const second = structuredClone(tower);
    second.id = "torre-b";
    second.revision = 2;
    catalog.configurations.unshift(second);
    const rank = required(tower.profiles[0]);
    async function winner(budgetCents = 450000) {
      const result = await query(catalog)({ ...input, budgetCents });
      return result.status === "recommended" && result.configuration.id;
    }
    expect(await winner()).toBe("torre-a");
    const part = required(second.items.find((i) => i.modelId === "memory"));
    part.quantity = 4;
    catalog.offers.push({
      ...memoryOffer(catalog),
      id: "kit",
      quantity: 4,
      pixCents: 60000,
    });
    expect(await winner()).toBe("torre-a");
    rank.rank = 2;
    expect(await winner()).toBe("torre-b");
    expect(await winner(442000)).toBe("torre-a");
  });
  it("mantém a versão publicada durante a revisão e não promove o rascunho após a retirada", async () => {
    const catalog = createCatalog("single");
    const published = required(catalog.configurations[0]);
    const draft = structuredClone(published);
    draft.status = "draft";
    draft.revision = published.revision + 1;
    const memory = required(
      draft.items.find((item) => item.modelId === "memory"),
    );
    memory.quantity = 4;
    catalog.offers.push({
      ...memoryOffer(catalog),
      id: "kit-rascunho",
      quantity: 4,
      pixCents: 55000,
    });
    catalog.configurations.unshift(draft);

    const recommend = query(catalog);
    expect(await recommend(input)).toMatchObject({
      status: "recommended",
      configuration: {
        id: published.id,
        revision: published.revision,
        totalCents: 442000,
      },
    });
    published.status = "archived";
    expect(await recommend(input)).toEqual({
      status: "unavailable",
      reason: "no-profile-evidence",
    });
    draft.status = "published";
    expect(await recommend(input)).toMatchObject({
      status: "recommended",
      configuration: {
        id: published.id,
        revision: draft.revision,
        totalCents: 441000,
      },
    });
  });
  it("rejeita o mesmo perfil publicado duas vezes com preferências diferentes", () => {
    const catalog = createCatalog("single");
    const tower = required(catalog.configurations[0]);
    const profile = required(tower.profiles[0]);
    tower.profiles.push({ ...profile, rank: profile.rank + 1 });
    expect(catalogSchema.safeParse(catalog).success).toBe(false);
  });
  it("rejeita dados sem integridade ou evidência", () => {
    const catalog = createCatalog("single");
    const tower = required(catalog.configurations[0]);
    for (const change of [
      { items: tower.items.slice(1) },
      { profiles: [{ ...tower.profiles[0], source: "" }] },
      { profiles: [{ ...tower.profiles[0], benchmark: { fps: 90 } }] },
    ]) {
      expect(
        catalogSchema.safeParse({
          ...catalog,
          configurations: [{ ...tower, ...change }],
        }).success,
      ).toBe(false);
    }
    expect(catalogSchema.safeParse({ ...catalog, stores: [] }).success).toBe(
      false,
    );
    expect(
      catalogSchema.safeParse({
        ...catalog,
        configurations: [tower, { ...tower, revision: 2 }],
      }).success,
    ).toBe(false);
  });
});

it("mantém a avaliação técnica e omite FPS sem tipo de métrica", async () => {
  const catalog = createCatalog("single");
  const evidence = catalog.configurations[0]?.profiles[0];
  if (!evidence?.benchmark) throw new Error("Medição ausente");
  evidence.benchmark = {
    fps: 140,
    preset: "baixo",
    source: "https://medicao.example/140-fps",
  };

  const result = await query(catalog)(input);
  expect(result).toMatchObject({
    status: "recommended",
    configuration: {
      profile: { rationale: evidence.rationale, source: evidence.source },
    },
  });
  if (result.status === "recommended")
    expect(result.configuration.profile.benchmark).toBeUndefined();
});

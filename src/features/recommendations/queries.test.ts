import { ZodError } from "zod";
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
import { createShowcaseQuery } from "../showcase/queries";
import { toGuidedConsultationResult } from "../guided-setup/consultation/consultation-result";
import { guidedConsultationResultSchema } from "../guided-setup/schemas";
import { recommendationSchema } from "./schemas";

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
  it.each(["cotidiano", "multitarefa"] as const)(
    "avalia o perfil de %s e responde sem dados de jogo",
    async (workload) => {
      const catalog = createCatalog("single");
      const tower = required(catalog.configurations[0]);
      const purpose = "study-work";
      const rationale = "Composição testada com navegador e editor de texto.";
      const request = { purpose, workload, budgetCents: 442000 };
      const raw = {
        ...catalog,
        configurations: [
          {
            ...tower,
            profiles: [
              ...tower.profiles,
              {
                purpose,
                workload,
                rationale,
                rank: 1,
                source: "https://dados.example/estudo",
              },
            ],
          },
        ],
      };
      const recommend = createRecommendationQuery(async () => raw, clock);
      const recommendation = await recommend(request);
      const result = toGuidedConsultationResult(recommendation);

      expect(result).toMatchObject({
        status: "recommended",
        configuration: {
          id: "torre-a",
          revision: 1,
          totalCents: 442000,
          evidence: {
            purpose,
            workload,
            rationale,
            reference: { simulated: true },
          },
        },
      });
      if (
        result.status !== "recommended" ||
        recommendation.status !== "recommended"
      )
        throw new Error("Torre esperada.");
      for (const field of [
        "game",
        "priority",
        "resolution",
        "benchmark",
        "fps",
      ])
        expect(result.configuration.evidence).not.toHaveProperty(field);
      expect(
        await recommend({
          ...request,
          workload: workload === "cotidiano" ? "multitarefa" : "cotidiano",
        }),
      ).toEqual({ status: "unavailable", reason: "no-profile-evidence" });

      for (const change of [
        { game: "cs2" },
        { priority: "fluidez" },
        { resolution: "1080p" },
        { fps: 120 },
        { benchmark: tower.profiles[0]?.benchmark },
      ]) {
        const profile = { ...recommendation.configuration.profile, ...change };
        const evidence = { ...result.configuration.evidence, ...change };
        expect(
          catalogSchema.safeParse({
            ...catalog,
            configurations: [{ ...tower, profiles: [profile] }],
          }).success,
        ).toBe(false);
        expect(
          recommendationSchema.safeParse({
            ...recommendation,
            configuration: { ...recommendation.configuration, profile },
          }).success,
        ).toBe(false);
        expect(
          guidedConsultationResultSchema.safeParse({
            ...result,
            configuration: { ...result.configuration, evidence },
          }).success,
        ).toBe(false);
      }
    },
  );

  it.each([
    { workload: undefined },
    { workload: "jogos" },
    { game: "cs2" },
    { priority: "fluidez" },
    { resolution: "1080p" },
    { fps: 120 },
  ])(
    "rejeita estudo sem perfil válido ou com campos de jogo (%j) antes da leitura",
    async (change) => {
      const load = vi.fn(async () => createCatalog("single"));
      const request = {
        purpose: "study-work",
        workload: "cotidiano",
        budgetCents: 442000,
        ...change,
      };
      await expect(
        createRecommendationQuery(load, clock)(request),
      ).rejects.toBeInstanceOf(ZodError);
      expect(load).not.toHaveBeenCalled();
    },
  );

  it("distingue a revisão técnica e a identidade de torres com o mesmo nome", async () => {
    const catalog = createCatalog("single");
    const original = required(catalog.configurations[0]);
    original.profiles.forEach((profile) => delete profile.benchmark);
    const recommendation = query(catalog);

    for (const [id, revision] of [
      ["torre-a", 1],
      ["torre-a", 2],
      ["outra-torre", 2],
    ] as const) {
      catalog.configurations[0] = { ...original, id, revision };
      expect(
        toGuidedConsultationResult(await recommendation(input)),
      ).toMatchObject({
        status: "recommended",
        configuration: { id, revision, name: "Torre A (simulação)" },
      });
    }
  });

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
        const recommend = createMockQuery();
        const request = {
          ...input,
          game,
          priority,
          budgetCents: 442000,
        };
        const result = await recommend(request);
        expect(await recommend({ ...request, purpose: "gaming" })).toEqual(
          result,
        );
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
    for (const offer of catalog.offers) offer.affiliate = !offer.affiliate;
    expect(await first()).toBe("alternativa");
    alternative.checkedAt = "2026-12-13T13:59:59Z";
    expect(await first()).toBe("oferta-cpu");
  });
  it.each([
    [450000, "torre-a", 442000],
    [500000, "torre-b", 462000],
  ] as const)(
    "mantém a preferência com teto de %i centavos apesar da ordem e da comissão",
    async (budgetCents, id, totalCents) => {
      const catalog = createCatalog();
      catalog.configurations.reverse();
      catalog.offers.reverse();
      const recommend = query(catalog);

      for (const affiliate of [true, false]) {
        for (const offer of catalog.offers)
          offer.affiliate = offer.modelId === "cpu-b" ? affiliate : !affiliate;
        expect(await recommend({ ...input, budgetCents })).toMatchObject({
          status: "recommended",
          configuration: { id, totalCents },
        });
      }
    },
  );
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
    expect(result.configuration.profile).not.toHaveProperty("benchmark.fps");
});

it("rejeita função incluída duplicada no mesmo modelo antes de publicar a cotação", async () => {
  const catalog = createCatalog();
  const processor = required(catalog.models.find(({ id }) => id === "cpu"));
  processor.included.push("cooling");

  await expect(query(catalog)(input)).rejects.toBeInstanceOf(ZodError);
});

it("exclui apenas a candidata sem avaliação para o perfil solicitado", async () => {
  const catalog = createCatalog();
  const preferred = required(
    catalog.configurations.find(({ id }) => id === "torre-b"),
  );
  preferred.profiles = preferred.profiles.filter(
    ({ game, priority }) => game !== "cs2" || priority !== "fluidez",
  );
  const recommend = query(catalog);
  const request = { ...input, budgetCents: 500000 };

  expect(await recommend(request)).toMatchObject({
    configuration: { id: "torre-a", totalCents: 442000 },
  });
  expect(await recommend({ ...request, priority: "qualidade" })).toMatchObject({
    configuration: { id: "torre-b", totalCents: 462000 },
  });
});

it("encontra o novo menor total quando faltam ofertas para a torre mais barata", async () => {
  const catalog = createCatalog();
  for (const offer of catalog.offers)
    if (offer.modelId === "cpu") offer.inStock = false;

  expect(await query(catalog)(input)).toEqual({
    status: "over-budget",
    minimumCents: 462000,
    missingCents: 12000,
  });
});

it("aceita modelos distintos da mesma categoria e soma cada oferta da quantidade exata", async () => {
  const catalog = createCatalog("single");
  const tower = required(catalog.configurations[0]);
  catalog.models.push({
    id: "memory-b",
    familyId: "series-memory",
    status: "published",
    name: "Módulo DDR4 · 16 GB",
    role: "memory",
    included: [],
  });
  tower.items.push({ modelId: "memory-b", quantity: 1 });
  catalog.offers.push({
    ...memoryOffer(catalog),
    id: "oferta-memory-b",
    modelId: "memory-b",
    quantity: 1,
    pixCents: 80001,
  });
  catalog.offers.push({
    ...memoryOffer(catalog),
    id: "oferta-memory-unitaria",
    quantity: 1,
    pixCents: 28000,
  });

  const result = await query(catalog)({ ...input, budgetCents: 522001 });

  expect(result).toMatchObject({
    configuration: {
      totalCents: 522001,
      items: expect.arrayContaining([
        expect.objectContaining({
          model: expect.objectContaining({ id: "memory" }),
          quantity: 2,
          offers: [expect.objectContaining({ pixCents: 56000 })],
        }),
        expect.objectContaining({
          model: expect.objectContaining({ id: "memory-b" }),
          quantity: 1,
          offers: [expect.objectContaining({ pixCents: 80001 })],
        }),
      ]),
    },
  });
});

it.each([
  ["tipo de métrica desconhecido", { metric: "desconhecido" }],
  ["fonte de medição inválida", { source: "sem endereço" }],
])("rejeita %s como erro estrutural", async (_, change) => {
  const catalog = createCatalog("single");
  const evidence = required(required(catalog.configurations[0]).profiles[0]);
  Object.assign(required(evidence.benchmark), change);

  await expect(query(catalog)(input)).rejects.toBeInstanceOf(ZodError);
});

it.each([
  { quantity: 0 },
  { pixCents: 4420.5 },
  { affiliate: "true" },
  { checkedAt: "2026-12-13T14:00:00" },
])("rejeita oferta com dado público inválido %j", async (change) => {
  const catalog = createCatalog("single");
  Object.assign(memoryOffer(catalog), change);

  await expect(query(catalog)(input)).rejects.toBeInstanceOf(ZodError);
});

it.each([
  ["sem configuração identificada", { configurationId: undefined }],
  ["de outra torre", { configurationId: "torre-c" }],
  ["de outra revisão", { revision: 2 }],
  ["de outro jogo", { game: "valorant" }],
  ["de outra prioridade", { priority: "qualidade" }],
  ["de outra resolução", { resolution: "1440p" }],
  ["de outro ajuste gráfico", { preset: "alto" }],
  ["de outra versão do jogo", { gameVersion: "1.9" }],
  ["sem a versão exigida para a avaliação", { gameVersion: undefined }],
])(
  "preserva a avaliação técnica e não publica a medição %s",
  async (_, change) => {
    const catalog = createCatalog("single");
    const evidence = required(required(catalog.configurations[0]).profiles[0]);
    Object.assign(evidence, { gameVersion: "2.0" });
    Object.assign(required(evidence.benchmark), { gameVersion: "2.0" }, change);
    const result = await query(catalog)(input);

    expect(result).toMatchObject({
      status: "recommended",
      configuration: { profile: { rationale: evidence.rationale } },
    });
    if (result.status === "recommended")
      expect(result.configuration.profile).not.toHaveProperty("benchmark.fps");
  },
);

it("publica uma medição individual mesmo quando a vitrine não pode comparar as candidatas", async () => {
  const catalog = createCatalog();
  delete required(required(catalog.configurations[0]).profiles[0]).benchmark;
  const selectedEvidence = required(
    required(catalog.configurations[1]).profiles[0],
  );
  delete required(selectedEvidence.benchmark).methodology;
  const request = { ...input, budgetCents: 500000 };

  const result = await query(catalog)(request);
  expect(result).toMatchObject({
    status: "recommended",
    configuration: {
      id: "torre-b",
      profile: { benchmark: { fps: 140, metric: "average-fps" } },
    },
  });

  const showcase = await createShowcaseQuery(
    async () => catalog,
    clock,
  )(request);
  if (showcase.status !== "available")
    throw new Error("Vitrine de teste indisponível.");
  expect(showcase.cards.map(({ id }) => id)).toEqual(["torre-a", "torre-b"]);
  expect(showcase.cards.map(({ profile }) => profile.benchmark)).toEqual([
    undefined,
    undefined,
  ]);
});

it.each(["avaliação", "medição"])(
  "impede credenciais na fonte de %s",
  async (kind) => {
    const catalog = createCatalog("single");
    const profile = required(required(catalog.configurations[0]).profiles[0]);
    const source = kind === "avaliação" ? profile : required(profile.benchmark);
    source.source = "https://teste:exemplo@fonte.invalid/";
    await expect(
      createRecommendationQuery(async () => catalog, clock)(input),
    ).rejects.toBeInstanceOf(ZodError);
  },
);

it("omite a média quando o ajuste da medição e da avaliação é desconhecido", async () => {
  const catalog = createCatalog("single");
  const evidence = required(required(catalog.configurations[0]).profiles[0]);
  evidence.preset = "unknown";
  required(evidence.benchmark).preset = "unknown";
  const result = await query(catalog)(input);
  expect(result).toMatchObject({
    status: "recommended",
    configuration: { profile: { benchmark: undefined } },
  });
});

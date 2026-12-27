import { z } from "zod";
import { createRecommendationQuery } from "../recommendations/queries";
import { createShowcaseCatalog } from "../../mocks/showcase";
import { expect, it } from "vitest";
import {
  createCatalog,
  isGamingProfile,
  referenceTime,
} from "../../mocks/catalog";
import { createShowcaseQuery } from "./queries";

const profile = { game: "cs2", priority: "fluidez", resolution: "1080p" };
const clock = () => new Date(referenceTime);

it("sem teto, explica a única configuração disponível e o total no PIX", async () => {
  const query = createShowcaseQuery(async () => createCatalog("single"), clock);
  expect(await query(profile)).toMatchObject({
    status: "available",
    cards: [
      {
        id: "torre-a",
        label: "Configuração disponível",
        totalCents: 442000,
        profile: { ...profile, rationale: expect.stringContaining("CS2") },
      },
    ],
  });
});

it("inclui R$ 4.420 exatos e informa a diferença de um centavo abaixo", async () => {
  const query = createShowcaseQuery(async () => createCatalog("single"), clock);
  expect(await query({ ...profile, budgetCents: 442000 })).toMatchObject({
    status: "available",
    cards: [{ totalCents: 442000 }],
  });
  expect(await query({ ...profile, budgetCents: 441999 })).toEqual({
    status: "over-budget",
    minimumCents: 442000,
    missingCents: 1,
  });
});

it.each(["unavailable", "expired", "empty"] as const)(
  "distingue %s sem total parcial ou diferença",
  async (scenario) => {
    const query = createShowcaseQuery(
      async () => createShowcaseCatalog(scenario),
      clock,
    );
    expect(await query({ ...profile, budgetCents: 1 })).toEqual(
      scenario === "empty"
        ? { status: "empty" }
        : { status: "unavailable", reason: "no-complete-offers" },
    );
  },
);

it("preserva as opções de 100 e 140 FPS sem publicar comparação quando falta metodologia nas duas", async () => {
  const catalog = createShowcaseCatalog("two-builds");
  for (const tower of catalog.configurations) {
    const benchmark = tower.profiles.find(isGamingProfile)?.benchmark;
    if (!benchmark) throw new Error("Medição ausente");
    delete benchmark.methodology;
  }

  const result = await createShowcaseQuery(async () => catalog, clock)(profile);

  expect(result).toMatchObject({
    status: "available",
    cards: [
      { id: "torre-a", label: "Configuração disponível", totalCents: 442000 },
    ],
  });
  if (result.status === "available")
    expect(result.cards[0]?.profile.benchmark).toBeUndefined();
});

it("ordena os três destaques distintos e identifica medição e fonte", async () => {
  const catalog = createShowcaseCatalog("full-showcase");
  expect(
    await createShowcaseQuery(async () => catalog, clock)(profile),
  ).toMatchObject({
    status: "available",
    cards: [
      { id: "torre-a", label: "Essencial", totalCents: 442000 },
      { id: "torre-b", label: "Equilibrada", totalCents: 462000 },
      {
        id: "torre-c",
        label: "Desempenho",
        totalCents: 492000,
        profile: {
          ...profile,
          benchmark: {
            fps: 180,
            preset: "baixo",
            source: "https://medicao.example/torre-c/cs2/fluidez",
          },
        },
      },
    ],
  });
});

it.each(["ausente", "outro ajuste", "empate"] as const)(
  "omite Desempenho sem superioridade comparável (%s)",
  async (reason) => {
    const catalog = createShowcaseCatalog("full-showcase");
    const evidence = catalog.configurations[0]?.profiles.find(isGamingProfile);
    if (!evidence?.benchmark) throw new Error("Medição ausente");
    if (reason === "ausente") delete evidence.benchmark;
    else if (reason === "outro ajuste") evidence.benchmark.preset = "alto";
    else evidence.benchmark.fps = 180;
    const result = await createShowcaseQuery(
      async () => catalog,
      clock,
    )(profile);
    expect(result).toMatchObject({
      status: "available",
      cards: [{ label: "Essencial" }, { label: "Equilibrada" }],
    });
    if (result.status === "available" && reason !== "empate")
      expect(result.cards[0]?.profile.benchmark).toBeUndefined();
  },
);

it.each([180, 200])(
  "preserva os FPS sem repassar Desempenho quando a Essencial empata ou vence com %i FPS",
  async (fps) => {
    const catalog = createShowcaseCatalog("full-showcase");
    const essential = catalog.configurations[0]?.profiles.find(isGamingProfile);
    if (!essential?.benchmark) throw new Error("Medição ausente");
    // A torre C (180 FPS) é avaliada antes da A, mas depois da Equilibrada.
    essential.rank = 4;
    essential.benchmark.fps = fps;

    const query = createShowcaseQuery(async () => catalog, clock);
    expect(await query(profile)).toMatchObject({
      status: "available",
      cards: [
        { id: "torre-a", label: "Essencial", profile: { benchmark: { fps } } },
        {
          id: "torre-b",
          label: "Equilibrada",
          profile: { benchmark: { fps: 140 } },
        },
      ],
    });
  },
);

it("omite todos os FPS se a terceira torre foi medida com outro ajuste válido", async () => {
  const catalog = createShowcaseCatalog("full-showcase");
  const third = catalog.configurations[2]?.profiles.find(isGamingProfile);
  if (!third?.benchmark) throw new Error("Medição ausente");
  third.preset = "alto";
  third.benchmark.preset = "alto";

  const result = await createShowcaseQuery(async () => catalog, clock)(profile);
  if (result.status !== "available") throw new Error("Vitrine indisponível");
  expect(
    result.cards.map(({ id, profile }) => [id, profile.benchmark]),
  ).toEqual([
    ["torre-a", undefined],
    ["torre-b", undefined],
  ]);
});

it("mantém o preço e a ordem sem FPS se falta a medição da Equilibrada", async () => {
  const catalog = createShowcaseCatalog("full-showcase");
  const balanced = catalog.configurations[1]?.profiles.find(isGamingProfile);
  if (!balanced) throw new Error("Perfil ausente");
  delete balanced.benchmark;

  const result = await createShowcaseQuery(async () => catalog, clock)(profile);
  if (result.status !== "available") throw new Error("Vitrine indisponível");
  expect(
    result.cards.map(({ label, totalCents, profile }) => [
      label,
      totalCents,
      profile.benchmark,
    ]),
  ).toEqual([
    ["Essencial", 442000, undefined],
    ["Equilibrada", 462000, undefined],
  ]);
});

it("mantém a medição no cartão neutro quando só uma torre cabe no teto", async () => {
  const query = createShowcaseQuery(
    async () => createShowcaseCatalog("full-showcase"),
    clock,
  );
  expect(await query({ ...profile, budgetCents: 442000 })).toMatchObject({
    status: "available",
    cards: [
      {
        id: "torre-a",
        label: "Configuração disponível",
        profile: { benchmark: { fps: 100 } },
      },
    ],
  });
});

it("mantém Equilibrada antes de Essencial e não repassa o destaque", async () => {
  const query = createShowcaseQuery(
    async () => createShowcaseCatalog("two-builds"),
    clock,
  );
  expect(await query(profile)).toMatchObject({
    status: "available",
    cards: [
      { id: "torre-a", label: "Equilibrada" },
      { id: "torre-b", label: "Desempenho" },
    ],
  });
});

it("desempata Essencial pelo ID antes da deduplicação, mesmo invertendo a entrada", async () => {
  const catalog = createShowcaseCatalog("full-showcase");
  const cpu = catalog.offers.find((offer) => offer.modelId === "cpu-b");
  if (!cpu) throw new Error("Processador ausente");
  cpu.pixCents = 30000; // R$ 300 de processador e R$ 720 da placa de vídeo igualam os R$ 1.020 da torre A.
  const query = createShowcaseQuery(async () => catalog, clock);
  for (const reverse of [false, true]) {
    if (reverse) catalog.configurations.reverse();
    expect(await query(profile)).toMatchObject({
      cards: [
        { id: "torre-a", label: "Essencial" },
        { id: "torre-b", label: "Equilibrada" },
        { id: "torre-c", label: "Desempenho" },
      ],
    });
  }
});

it("não repassa Essencial em empate e usa título neutro se sobrar só a vencedora", async () => {
  const catalog = createShowcaseCatalog("two-builds");
  const cpu = catalog.offers.find((offer) => offer.modelId === "cpu-b");
  const evidence = catalog.configurations[0]?.profiles.find(isGamingProfile);
  if (!cpu || !evidence?.benchmark) throw new Error("Fixture incompleta");
  cpu.pixCents = 30000;
  evidence.benchmark.fps = 200;
  const query = createShowcaseQuery(async () => catalog, clock);
  const expected = {
    cards: [{ id: "torre-a", label: "Configuração disponível" }],
  };
  expect(await query(profile)).toMatchObject(expected);
  catalog.configurations.reverse();
  expect(await query(profile)).toMatchObject(expected);
});

it.each([
  { game: "outro" },
  { priority: "outro" },
  { resolution: "4k" },
  { budgetCents: 0 },
  { budgetCents: 1.5 },
  { budgetCents: Number.MAX_SAFE_INTEGER + 1 },
  { budgetCents: "442000" },
])("rejeita filtros inválidos antes da leitura %j", async (change) => {
  const query = createShowcaseQuery(async () => {
    throw new Error("Leitura inesperada");
  }, clock);
  await expect(query({ ...profile, ...change })).rejects.toBeInstanceOf(
    z.ZodError,
  );
});

it("preserva o teto obrigatório do Guiado", async () => {
  await expect(
    createRecommendationQuery(
      async () => createCatalog("single"),
      clock,
    )(profile),
  ).rejects.toBeInstanceOf(z.ZodError);
});

it("rejeita catálogo com evidência sem fonte", async () => {
  const catalog = createCatalog("single");
  const evidence = catalog.configurations[0]?.profiles.find(isGamingProfile);
  if (!evidence) throw new Error("Perfil ausente");
  evidence.source = "";
  await expect(
    createShowcaseQuery(async () => catalog, clock)(profile),
  ).rejects.toBeInstanceOf(z.ZodError);
});

it("compara somente candidatas dentro do teto e deduplica Equilibrada quando ela vence Desempenho", async () => {
  const catalog = createShowcaseCatalog("full-showcase");
  const outsideBudget =
    catalog.configurations[2]?.profiles.find(isGamingProfile);
  if (!outsideBudget) throw new Error("Perfil ausente");
  delete outsideBudget.benchmark;
  const query = createShowcaseQuery(async () => catalog, clock);
  expect(await query({ ...profile, budgetCents: 462000 })).toMatchObject({
    cards: [
      {
        id: "torre-a",
        label: "Essencial",
        profile: { benchmark: { fps: 100 } },
      },
      {
        id: "torre-b",
        label: "Equilibrada",
        profile: { benchmark: { fps: 140 } },
      },
    ],
  });
});

it("distingue catálogo vazio, ausência de avaliação e falta de oferta completa", async () => {
  const catalog = createCatalog("single");
  const tower = catalog.configurations[0];
  if (!tower) throw new Error("Torre ausente na fixture");
  const filters = { ...profile, budgetCents: 450000 };
  const recommend = createRecommendationQuery(async () => catalog, clock);
  const showcase = createShowcaseQuery(async () => catalog, clock);

  const profiles = tower.profiles;
  tower.profiles = [];
  const withoutEvidence = {
    status: "unavailable",
    reason: "no-profile-evidence",
  };
  expect(await recommend(filters)).toEqual(withoutEvidence);
  expect(await showcase(filters)).toEqual(withoutEvidence);

  tower.profiles = profiles;
  catalog.offers = [];
  const withoutOffers = { status: "unavailable", reason: "no-complete-offers" };
  expect(await recommend(filters)).toEqual(withoutOffers);
  expect(await showcase(filters)).toEqual(withoutOffers);

  catalog.configurations = [];
  expect(await recommend(filters)).toEqual({
    status: "unavailable",
    reason: "empty-catalog",
  });
  expect(await showcase(filters)).toEqual({ status: "empty" });
});

it("publica uma justificativa e uma fonte editorial específicas para cada torre e perfil", async () => {
  const load = createShowcaseQuery(async () => createCatalog(), clock);
  const rationales = new Set<string>();
  const sources = new Set<string>();
  const contexts = {
    cs2: { fluidez: "disputas de mira", qualidade: "modelos e superfícies" },
    valorant: {
      fluidez: "trocas rápidas de alvo",
      qualidade: "efeitos das habilidades",
    },
  } as const;

  for (const [game, name] of [
    ["cs2", "CS2"],
    ["valorant", "Valorant"],
  ] as const) {
    for (const priority of ["fluidez", "qualidade"] as const) {
      const result = await load({ ...profile, game, priority });
      expect(result.status).toBe("available");
      if (result.status !== "available") continue;
      expect(result.cards.map(({ id }) => id)).toEqual([
        "torre-a",
        "torre-b",
        "torre-c",
      ]);
      for (const { profile: evidence } of result.cards) {
        rationales.add(evidence.rationale);
        sources.add(evidence.source);
      }
      for (const { profile: evidence } of result.cards) {
        expect.soft(evidence.rationale).toContain(name);
        expect.soft(evidence.rationale).toContain(contexts[game][priority]);
      }
    }
  }

  expect(rationales.size).toBe(12);
  expect(sources.size).toBe(12);
});

it.each([
  [{ gameVersion: "outra-versão" }, { gameVersion: "outra-versão" }],
  [{}, { revision: 2 }],
  [{}, { protocolId: "outro-protocolo" }],
  [{}, { methodology: undefined }],
  [{}, { upscaling: "not-applicable" }],
  [{}, { frameGeneration: "disabled" }],
  [{}, { upscaling: "FSR Quality" }],
  [{}, { frameGeneration: "FSR Frame Generation" }],
  [{}, { methodology: "Média em replay de campeonato." }],
])(
  "omite comparações quando uma medição tem contexto incompatível ou condição diferente (%j, %j)",
  async (profileFields, benchmarkFields) => {
    const catalog = createCatalog();
    const evidence = catalog.configurations[0]?.profiles.find(isGamingProfile);
    if (!evidence?.benchmark) throw new Error("Medição ausente");
    Object.assign(evidence, profileFields);
    Object.assign(evidence.benchmark, benchmarkFields);

    const result = await createShowcaseQuery(
      async () => catalog,
      clock,
    )({
      game: "cs2",
      priority: "fluidez",
      resolution: "1080p",
      budgetCents: 500000,
    });

    if (result.status !== "available") throw new Error("Vitrine indisponível.");
    expect(result.cards.map(({ id }) => id)).toEqual(["torre-a", "torre-b"]);
    expect(result.cards.map(({ profile }) => profile.benchmark)).toEqual([
      undefined,
      undefined,
    ]);
  },
);

it("compara FPS sob o mesmo protocolo, modo de reconstrução e geração desativada", async () => {
  const catalog = createShowcaseCatalog("two-builds");
  for (const tower of catalog.configurations) {
    const benchmark = tower.profiles.find(isGamingProfile)?.benchmark;
    if (!benchmark) throw new Error("Medição ausente");
    benchmark.upscaling = "FSR Quality";
    benchmark.frameGeneration = "disabled";
  }
  const result = await createShowcaseQuery(async () => catalog, clock)(profile);
  expect(result).toMatchObject({
    cards: [
      {
        id: "torre-a",
        label: "Equilibrada",
        profile: { benchmark: { fps: 100 } },
      },
      {
        id: "torre-b",
        label: "Desempenho",
        profile: { benchmark: { fps: 140 } },
      },
    ],
  });
});

it("omite FPS quando a versão do jogo é desconhecida em todas as medições", async () => {
  const catalog = createShowcaseCatalog("two-builds");
  for (const tower of catalog.configurations) {
    const evidence = tower.profiles.find(isGamingProfile);
    if (!evidence?.benchmark) throw new Error("Medição ausente");
    delete evidence.gameVersion;
    delete evidence.benchmark.gameVersion;
  }

  const result = await createShowcaseQuery(async () => catalog, clock)(profile);

  expect(result).toMatchObject({
    status: "available",
    cards: [{ id: "torre-a", label: "Configuração disponível" }],
  });
  if (result.status === "available")
    expect(result.cards[0]?.profile.benchmark).toBeUndefined();
});

it.each([
  ["protocolId", undefined],
  ["protocolId", "unknown"],
  ["methodology", "unknown"],
  ["gameVersion", "unknown"],
  ["preset", "unknown"],
  ["upscaling", undefined],
  ["frameGeneration", undefined],
  ["upscaling", "unknown"],
  ["frameGeneration", "unknown"],
] as const)(
  "não compara candidatas com %s desconhecido nas duas medições (%s)",
  async (condition, setting) => {
    const catalog = createShowcaseCatalog("two-builds");
    for (const tower of catalog.configurations) {
      const evidence = tower.profiles.find(isGamingProfile);
      if (!evidence?.benchmark) throw new Error("Medição ausente");
      if (condition === "preset") evidence.benchmark.preset = "unknown";
      else evidence.benchmark[condition] = setting;
      if (condition === "gameVersion" || condition === "preset")
        evidence[condition] = setting;
    }

    const result = await createShowcaseQuery(
      async () => catalog,
      clock,
    )(profile);

    expect(result).toMatchObject({
      status: "available",
      cards: [{ id: "torre-a", label: "Configuração disponível" }],
    });
    if (result.status === "available")
      expect(result.cards[0]?.profile.benchmark).toBeUndefined();
  },
);

it("não compara uma fonte real e uma fonte .example sem sinalizador de simulação", async () => {
  const catalog = createCatalog();
  for (const tower of catalog.configurations) {
    const measurement = tower.profiles.find(isGamingProfile)?.benchmark;
    if (!measurement) throw new Error("Medição ausente");
    delete measurement.simulated;
    if (tower.id === "torre-b")
      measurement.source = "https://laboratorio.test/avaliacoes/cs2";
  }
  const result = await createShowcaseQuery(async () => catalog, clock)(profile);
  if (result.status !== "available") throw new Error("Vitrine indisponível.");
  expect(result.cards.map(({ profile }) => profile.benchmark)).toEqual([
    undefined,
    undefined,
  ]);
});

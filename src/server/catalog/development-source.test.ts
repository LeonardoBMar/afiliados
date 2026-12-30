import "server-only";
import { readResults } from "@/features/search/dal";
import { createProductDetailQuery } from "@/features/catalog/product-detail";
import { createOfferCheck } from "@/features/search/offers";
import { readBuildPrices } from "@/features/build/pricing";
import { highlightIds } from "@/features/radar/product-page";
import {
  createRadarQuery,
  createRadarRevalidation,
} from "@/features/radar/queries";
import { radarCatalogSchema } from "@/features/radar/schemas";
import { createRecommendationQuery } from "@/features/recommendations/queries";

import { setTimeout as delay } from "node:timers/promises";
import { afterEach, expect, it, vi } from "vitest";
import type { GuidedDemoScenario } from "@/features/guided-setup/schemas";
import { developmentCatalog } from "./development-source";
import { createSuggestionQuery } from "@/features/search/suggestions";
import { createShowcaseQuery } from "@/features/showcase/queries";
import { createSearchQuery } from "@/features/search/queries";

vi.mock("server-only", () => ({}));
const runtime = vi.hoisted(() => ({ isDevelopment: true }));
vi.mock("@/lib/env/server", () => runtime);
vi.mock("node:timers/promises", { spy: true });

afterEach(() => {
  runtime.isDevelopment = true;
  vi.resetAllMocks();
});

function initial(
  scenario: GuidedDemoScenario,
  readNumber = 1,
  signal = new AbortController().signal,
) {
  return developmentCatalog({
    journey: "guided",
    scenario,
    stage: "initial",
    readNumber,
    signal,
  });
}

function exit(scenario: GuidedDemoScenario) {
  return developmentCatalog({ journey: "guided", scenario, stage: "exit" });
}

const available = {
  configurations: expect.arrayContaining([
    expect.objectContaining({ id: "torre-a" }),
  ]),
};
const unavailable = "Serviço indisponível na simulação.";

it("compartilha as identidades da Busca, Radar e Minha Build sem duplicar a GPU da torre", async () => {
  const search = createSearchQuery(developmentCatalog({ journey: "search" }));
  const first = await search("");
  const second = await search("", undefined, { page: 2 });
  const items = [...first.items, ...second.items];
  expect(items).toHaveLength(first.total);
  expect(new Set(items.map((item) => item.id)).size).toBe(first.total);
  const addable = items.filter((item) =>
    ["component", "peripheral", "accessory"].includes(item.kind),
  );
  expect(addable.map((i) => i.id)).toEqual(
    expect.arrayContaining([
      "vector-m2",
      "nova-x4",
      "quartz-g8",
      "axis-k75",
      "flux-d16",
      "video-b",
      "arc-desk",
      "gpu-4060",
    ]),
  );
  expect(items.filter((i) => i.id === "video-b")).toHaveLength(1);
  const source = developmentCatalog({ journey: "build" });
  expect(addable.some((i) => i.pixCents === undefined)).toBe(true);
  for (const item of addable) {
    const result = await readBuildPrices(source, {
      formatVersion: 1,
      editRevision: 0,
      items: [{ modelId: item.id, quantity: 1, mode: "buy", kind: item.kind }],
    });
    expect(result).toMatchObject({
      status: "available",
      items: [
        {
          name: item.name,
          ...(item.pixCents === undefined ? { status: "no-offer" } : {}),
        },
      ],
    });
  }
});

it("preserva modelos, variantes e ofertas dos periféricos entre Busca e ficha", async () => {
  const search = createSearchQuery(developmentCatalog({ journey: "search" }));
  const detail = createProductDetailQuery(
    developmentCatalog({ journey: "detail" }),
  );
  const items = (await search("periféricos")).items;
  expect(items.map((item) => item.id)).toEqual(
    expect.arrayContaining([
      "horizon-27q",
      "horizon-24f",
      "echo-h7",
      "echo-h7-wired",
      "axis-k75-tkl",
      "vector-m2-wired",
      "arc-pad",
    ]),
  );
  expect(items.find((item) => item.id === "arc-24")?.attributes).toStrictEqual(
    {},
  );
  const accessories = (await search("acessórios")).items;
  expect(accessories.find((item) => item.id === "arc-hub")).toMatchObject({
    pixCents: 8900,
  });
  for (const item of [...items, ...accessories]) {
    if (item.category === "suporte") continue;
    expect(item.offerId).toBeDefined();
    const result = await detail({ modelId: item.id });
    expect(result).toMatchObject({
      status: "available",
      offers: expect.arrayContaining([
        expect.objectContaining({
          offer: expect.objectContaining({
            id: item.offerId,
            pixCents: item.pixCents,
            store: item.store,
          }),
        }),
      ]),
    });
  }
});

it("bloqueia a criação da fonte fora do desenvolvimento", () => {
  runtime.isDevelopment = false;
  expect(() => initial("available")).toThrow(
    "Simulações disponíveis apenas em desenvolvimento.",
  );
});

it("recupera somente a falha da vitrine ao repetir a leitura", async () => {
  const failure = { journey: "showcase", scenario: "failure" } as const;
  await expect(
    developmentCatalog({ ...failure, retry: false }).load(),
  ).rejects.toThrow("Falha simulada na leitura do catálogo");
  await expect(
    developmentCatalog({ ...failure, retry: true }).load(),
  ).resolves.toMatchObject(available);
  await expect(
    developmentCatalog({
      journey: "showcase",
      scenario: "empty",
      retry: true,
    }).load(),
  ).resolves.toMatchObject({ configurations: [] });
});

it("distingue falha da recomendação e resposta inválida nas duas etapas do Guiado", async () => {
  await expect(
    developmentCatalog({
      journey: "recommendation",
      scenario: "failure",
    }).load(),
  ).rejects.toThrow("Falha simulada na leitura do catálogo");
  await expect(initial("failure").load()).resolves.toBeNull();
  await expect(exit("failure").load()).resolves.toBeNull();
});

it.each([
  ["falha-transitoria", 1],
  ["recuperacao-manual", 2],
] as const)(
  "recupera %s após %i leituras indisponíveis",
  async (scenario, failures) => {
    for (let read = 1; read <= failures; read++)
      await expect(initial(scenario, read).load()).rejects.toThrow(unavailable);
    await expect(initial(scenario, failures + 1).load()).resolves.toMatchObject(
      available,
    );
    await expect(exit(scenario).load()).resolves.toMatchObject(available);
  },
);

it("separa a indisponibilidade persistente da falha ao reconferir", async () => {
  await expect(initial("servico-indisponivel", 3).load()).rejects.toThrow(
    unavailable,
  );
  await expect(exit("servico-indisponivel").load()).resolves.toMatchObject(
    available,
  );
  await expect(initial("reconfirmation-failure").load()).resolves.toMatchObject(
    available,
  );
  await expect(exit("reconfirmation-failure").load()).rejects.toThrow(
    unavailable,
  );
});

it("atrasa a vitrine lenta em 2,5 segundos", async () => {
  vi.mocked(delay).mockResolvedValueOnce(undefined);
  const source = developmentCatalog({
    journey: "showcase",
    scenario: "slow-response",
    retry: false,
  });
  await expect(source.load()).resolves.toMatchObject(available);
  expect(delay).toHaveBeenCalledWith(2500);
});

it.each([
  ["demora", 4000],
  ["timeout", 10000],
] as const)(
  "aplica %s só na primeira leitura e permite cancelar a espera",
  async (scenario, ms) => {
    const controller = new AbortController();
    const pending = initial(scenario, 1, controller.signal).load();
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(delay).toHaveBeenCalledWith(ms, undefined, {
      signal: controller.signal,
    });
    vi.mocked(delay).mockResolvedValue(undefined);
    const first = initial(scenario).load();
    if (scenario === "timeout")
      await expect(first).rejects.toThrow("Tempo excedido na simulação.");
    else await expect(first).resolves.toMatchObject(available);
    await expect(initial(scenario, 2).load()).resolves.toMatchObject(available);
    await expect(exit(scenario).load()).resolves.toMatchObject(available);
    expect(delay).toHaveBeenCalledTimes(2);
  },
);

it("preserva o milissegundo que distingue a consulta e a saída no limite comercial", () => {
  const boundary = Date.parse("2026-12-13T15:00:00Z");
  for (const scenario of [
    "promotion-ends-on-exit",
    "offer-expires-on-exit",
  ] as const) {
    expect(initial(scenario).clock().getTime()).toBe(boundary - 1);
    expect(exit(scenario).clock().getTime()).toBe(boundary);
  }
  expect(exit("offer-before-expiry-on-exit").clock().getTime()).toBe(
    boundary - 1,
  );
  expect(
    developmentCatalog({ journey: "recommendation", scenario: "available" })
      .clock()
      .getTime(),
  ).toBe(boundary);
});

it("recorta na fonte e distingue falta de evidência de catálogo sem configurações", async () => {
  const source = initial("single-build");
  const profile = { purpose: "study-work", workload: "multitarefa" } as const;
  const request = { kind: "profile", profile } as const;
  await expect(source.load(request)).resolves.toEqual({
    stores: [],
    models: [],
    offers: [],
    configurations: [],
    noProfileEvidence: true,
  });
  const query = createRecommendationQuery(source.load, source.clock);
  await expect(query({ ...profile, budgetCents: 500000 })).resolves.toEqual({
    status: "unavailable",
    reason: "no-profile-evidence",
  });
  await expect(initial("empty").load(request)).resolves.toEqual({
    stores: [],
    models: [],
    offers: [],
    configurations: [],
  });
  const invalid = { ...request, profile: { ...profile, extra: true } };
  await expect(source.load(invalid)).rejects.toThrow();
});

it("entrega só os destaques ou o modelo reconferido e preserva o resultado da página", async () => {
  const source = developmentCatalog({
    journey: "radar",
    highlightIds,
    scenario: "full-radar",
    phase: "initial",
  });
  const load = vi.fn(source.load);
  const list = createRadarQuery(load, source.clock);
  const reference = createRadarQuery(() => source.load(), source.clock);
  for (const view of ["highlights", "all"] as const) {
    const result = await list({ view });
    expect(load).toHaveBeenLastCalledWith({ kind: "page", view });
    expect(result).toEqual(await reference({ view }));
    const response = radarCatalogSchema.parse(
      await load.mock.results.at(-1)?.value,
    );
    expect(response.models).toHaveLength(view === "highlights" ? 4 : 6);
  }
  const result = await list({ view: "all" });
  const card =
    result.status === "available" &&
    result.cards.find((c) => c.model.id === "video-b");
  if (!card) throw new Error("GPU ausente.");
  await expect(
    createRadarRevalidation(
      load,
      source.clock,
    )({ modelId: "video-b", selection: card.selection }),
  ).resolves.toEqual({ status: "confirmed" });
  expect(load).toHaveBeenLastCalledWith({ kind: "model", modelId: "video-b" });
  const response = radarCatalogSchema.parse(
    await load.mock.results.at(-1)?.value,
  );
  expect(response.models.map((m) => m.id)).toEqual(["video-b"]);
  expect(response.stores.map((s) => s.id)).toEqual(["loja-a"]);
  expect(response.offers).toHaveLength(1);
});

it("recorta peças e periféricos da mesma fonte para a Minha Build", async () => {
  const source = developmentCatalog({ journey: "build" });
  const ids = ["video-b", "vector-m2"];
  const slice = await source.load({ kind: "models", modelIds: ids });
  expect(slice).toMatchObject({
    models: [{ id: "video-b" }, { id: "vector-m2" }],
  });
  const prices = await readBuildPrices(source, {
    formatVersion: 1,
    editRevision: 0,
    items: ids.map((modelId, index) => ({
      modelId,
      quantity: 1,
      mode: "buy",
      kind: index ? "peripheral" : "component",
    })),
  });
  expect(prices).toMatchObject({
    status: "available",
    pc: { status: "subtotal", knownCents: 72000 },
    peripherals: { knownCents: 24990 },
    combined: { knownCents: 96990 },
  });
  expect(JSON.stringify(prices)).not.toContain("https://");
  runtime.isDevelopment = false;
  expect(() => developmentCatalog({ journey: "build" })).toThrow();
});

it("reconhece apenas evidência publicada para as peças, quantidades e perfil atuais", async () => {
  const { createCatalog } = await import("../../mocks/catalog");
  const tower = createCatalog("single").configurations[0];
  if (!tower) throw Error("Torre ausente");
  const source = developmentCatalog({ journey: "build" });
  const build = {
    formatVersion: 1,
    editRevision: 2,
    origin: { id: "torre-a", revision: 99 },
    profile: { game: "cs2", priority: "fluidez", resolution: "1080p" },
    items: tower.items.map((part) => ({
      ...part,
      kind: "component",
      mode: "reuse",
    })),
  };
  const prices = await readBuildPrices(source, build);
  expect(prices).toMatchObject({
    evidence: {
      id: "torre-a",
      revision: 1,
      hasProfile: true,
      hasBenchmark: true,
    },
  });
  expect(prices).toMatchObject({ personalized: false });
  const partial = {
    ...build,
    origin: { id: tower.id, revision: tower.revision },
    items: build.items.slice(0, 1),
  };
  expect(await readBuildPrices(source, partial)).toMatchObject({
    personalized: true,
  });
  const benchmark = { fps: 100, preset: "baixo" };
  expect(prices).toMatchObject({ evidence: { benchmark } });
  expect(JSON.stringify(prices)).not.toContain("https:");
  const single = {
    load: async () => createCatalog("single"),
    clock: source.clock,
  };
  const guided = createRecommendationQuery(single.load, single.clock);
  const showcase = createShowcaseQuery(single.load, single.clock);
  const search = createSearchQuery(developmentCatalog({ journey: "search" }));
  const reviewed = {
    id: tower.id,
    revision: tower.revision,
    profile: { benchmark },
  };
  expect(await guided({ ...build.profile, budgetCents: 442000 })).toMatchObject(
    { configuration: reviewed },
  );
  expect(await showcase(build.profile)).toMatchObject({ cards: [reviewed] });
  expect(
    (await search("cs2")).items.find((item) => item.id === tower.id),
  ).toMatchObject({ ...benchmark, revision: tower.revision });
  const other = createCatalog().configurations.find((t) => t.id === "torre-b");
  if (!other) throw Error("Torre B ausente");
  const alternate = other.items.map((part) => ({
    ...part,
    kind: "component",
    mode: "buy",
  }));
  const edit = (items: typeof build.items) =>
    readBuildPrices(source, { ...build, items });
  const unreviewed = { status: "available", evidence: undefined };
  expect(
    await edit(
      build.items.map((part) =>
        part.modelId === "memory" ? { ...part, quantity: 1 } : part,
      ),
    ),
  ).toMatchObject(unreviewed);
  expect(await edit(alternate)).toMatchObject({
    evidence: { id: "torre-b", benchmark: { fps: 140 } },
  });
  expect(
    await edit(alternate.filter((part) => part.modelId !== "video-b")),
  ).toMatchObject(unreviewed);
  expect(await edit(build.items)).toEqual(prices);
});
it("limita anúncios e modelos ao recorte solicitado pela busca e pelas sugestões", async () => {
  const source = developmentCatalog({ journey: "search" });
  const load = vi.fn(source.load);
  const search = createSearchQuery({ ...source, load });
  await search("RTX4060");
  const data = await load.mock.results[0]!.value;
  expect(data.models.map((model: { id: string }) => model.id).sort()).toEqual([
    "gpu-4060",
    "gpu-4060-ti",
  ]);
  expect(data.offers.map((o: { modelId: string }) => o.modelId).sort()).toEqual(
    ["gpu-4060", "gpu-4060", "gpu-4060-ti"],
  );
  expect(data.configurations).toHaveLength(0);
  expect((await search("ryzem 5600")).correction).toBe("Ryzen 5600");
  const suggest = createSuggestionQuery({ ...source, load });
  expect(await suggest("mo")).toContainEqual(
    expect.objectContaining({ id: "vector-m2" }),
  );
  expect((await load.mock.results.at(-1)!.value).models).toMatchObject([
    { id: "vector-m2" },
    { id: "vector-m2-wired" },
  ]);
  expect(
    (await suggest("cs2")).filter((s) => s.kind === "configuration"),
  ).toHaveLength(3);
});

it("usa a mesma ficha do Atlas G no detalhe e na Busca sem publicar as peças como resultados", async () => {
  const request = {
    kind: "search",
    query: "",
    suggestions: false,
    preview: { item: "atlas-g" },
  } as const;
  const source = developmentCatalog({ journey: "search" });
  const detail = await developmentCatalog({ journey: "detail" }).load({
    kind: "detail",
    modelId: "atlas-g",
  });
  if (!detail || typeof detail !== "object" || !("desktop" in detail))
    throw new Error("Ficha ausente");
  expect(detail.desktop).toMatchObject({
    revision: {
      connectivity: { wifi: { state: "present", standard: "Wi-Fi 6" } },
    },
    conditions: expect.arrayContaining(
      ["configured", "partial-assembly", "without-os"].map((status) =>
        expect.objectContaining({
          assembly: expect.objectContaining({ status }),
        }),
      ),
    ),
  });
  expect(await source.load(request)).toMatchObject({
    models: [{ id: "atlas-g" }],
    desktopModels: expect.arrayContaining([
      expect.objectContaining({ id: "gpu-4060" }),
      expect.objectContaining({ id: "cpu-b" }),
    ]),
    desktops: [detail.desktop],
  });
  expect(
    await source.load({ ...request, preview: { item: "gpu-4060" } }),
  ).toMatchObject({ desktops: [], desktopModels: [] });
});

it("isola cinco PCs na simulação de comparação e mantém o modelo esgotado identificável", async () => {
  const filters = { facets: { categoria: ["computador"] } };
  const comparison = { ...filters, scenario: "comparacao" as const };
  const normal = createSearchQuery(developmentCatalog({ journey: "search" }));
  const result = await readResults("", undefined, comparison);
  expect(
    Object.fromEntries(result.items.map(({ id, pixCents }) => [id, pixCents])),
  ).toStrictEqual({
    "atlas-g": 449_000,
    "atlas-g-flex": 429_000,
    "atlas-home": 249_000,
    "atlas-pro": 519_000,
    "atlas-plus": undefined,
  });
  expect(
    (await readResults("", undefined, { ...comparison, inStock: true })).total,
  ).toBe(4);
  expect((await normal("", undefined, filters)).items).toMatchObject([
    { id: "atlas-g" },
  ]);
});

it.each([
  ["atlas-home", 249_000, 12],
  ["atlas-pro", 519_000, 24],
] as const)(
  "mantém preço e garantia de %s entre a comparação e o detalhe",
  async (modelId, pixCents, months) => {
    const detail = createProductDetailQuery(
      developmentCatalog({ journey: "detail" }),
    );
    const result = await detail({ modelId });
    expect(result).toMatchObject({
      status: "available",
      offers: [{ offer: { pixCents } }],
      desktop: {
        choices: [
          {
            condition: { warranty: expect.stringContaining(`${months} meses`) },
          },
        ],
      },
    });
    const check = createOfferCheck(developmentCatalog({ journey: "search" }));
    if (result.status === "available")
      expect((await check({ modelId })).offers).toEqual(result.offers);
  },
);

it("mantém a ficha do Atlas Plus sem liberar preço nem oferta", async () => {
  const detail = createProductDetailQuery(
    developmentCatalog({ journey: "detail" }),
  );
  expect(await detail({ modelId: "atlas-plus" })).toMatchObject({
    status: "no-price",
    desktop: { choices: [] },
  });
});

it("identifica e precifica a revisão publicada sem atribuí-la à composição histórica", async () => {
  const result = await readBuildPrices(
    developmentCatalog({ journey: "build" }),
    {
      formatVersion: 1,
      editRevision: 1,
      origin: { kind: "desktop", id: "atlas-g", revision: 2 },
      items: [
        { kind: "component", modelId: "cpu-b", quantity: 1, mode: "buy" },
      ],
    },
  );
  expect(result).toMatchObject({
    status: "available",
    desktopOrigin: {
      slug: "atlas-g",
      name: "Atlas G",
      revision: 1,
      priceCents: 475000,
      verified: false,
    },
    personalized: false,
  });
});

import { expect, it } from "vitest";
import { createDesktopMarket } from "@/mocks/desktop-offers";
import {
  createAtlasRevision,
  createIntegratedAtlasRevision,
  manualSource,
} from "@/mocks/desktop-revision";
import { discoverDesktop } from "./desktop-discovery";

it("mantém a ficha sem preço ao esgotar o estoque e oculta o PC sem vínculo comercial", () => {
  const { catalog, conditions, now } = createDesktopMarket();
  const revision = createAtlasRevision();
  const offer = catalog.offers.find(
    (entry) => entry.modelId === revision.desktopId,
  );
  if (!offer) throw new Error("Oferta do Atlas G ausente");
  offer.inStock = false;
  expect(discoverDesktop({ catalog, revision, conditions, now })).toMatchObject(
    {
      offers: [],
    },
  );
  expect(
    discoverDesktop({ catalog, revision, conditions: [], now }),
  ).toBeUndefined();
});
it.each([
  "cpu",
  "graphics",
  "memory",
  "storage",
  "motherboard",
  "powerSupply",
] as const)("exige referência identificada de %s", (role) => {
  const { catalog, conditions, now } = createDesktopMarket();
  const revision = createAtlasRevision();
  const composition = {
    kind: "partial" as const,
    items: revision.composition.items.filter((item) => item.role !== role),
    gaps: [{ role, kind: "unknown" as const }],
  };
  expect(
    discoverDesktop({
      catalog,
      revision: { ...revision, composition },
      conditions,
      now,
    }),
  ).toBeUndefined();
  expect(
    discoverDesktop({
      catalog,
      revision: {
        ...revision,
        composition: {
          ...composition,
          gaps: [
            {
              role,
              kind: "unknown",
              summary: "Especificação declarada",
              source: manualSource,
            },
          ],
        },
      },
      conditions,
      now,
    }),
  ).toBeUndefined();
});

it("prioriza o modelo exato da revisão sobre o nome parcial da ficha geral", () => {
  const { catalog, conditions, now } = createDesktopMarket();
  const revision = createAtlasRevision();
  for (const model of catalog.models) {
    if (model.id === "gpu-4060") model.name = "GeForce RTX 4060 Ti";
    if ("kind" in model && model.id === revision.desktopId) {
      model.technical = {
        graphics: { value: "GeForce RTX 4060", source: manualSource },
      };
    }
  }
  expect(
    discoverDesktop({ catalog, conditions, now, revision })?.attributes.gpu,
  ).toEqual(["GeForce RTX 4060 Ti"]);
});

it("exige evidência para o vídeo integrado", () => {
  const { catalog, conditions, now } = createDesktopMarket();
  const revision = createIntegratedAtlasRevision();
  expect(
    discoverDesktop({ catalog, revision, conditions, now }),
  ).toBeUndefined();
  const graphics = {
    cpu: { id: "cpu" },
    motherboard: { id: "motherboard" },
    usable: true as const,
    source: manualSource,
  };
  expect(
    discoverDesktop({
      catalog,
      revision: { ...revision, inclusions: { graphics } },
      conditions,
      now,
    })?.attributes.gpu,
  ).toEqual(["Vídeo integrado"]);
});
it("apresenta perfil e FPS somente da configuração avaliada, sem esconder a ficha", () => {
  const { catalog, conditions, now } = createDesktopMarket();
  const revision = createAtlasRevision();
  const model = catalog.models.find((item) => item.id === revision.desktopId);
  const profile =
    model && "profiles" in model ? model.profiles?.[0] : undefined;
  if (!profile || profile.purpose === "study-work")
    throw new Error("Perfil do Atlas ausente");
  profile.benchmark = {
    configurationId: revision.desktopId,
    revision: 1,
    game: profile.game,
    priority: profile.priority,
    resolution: profile.resolution,
    scope: "complete-system",
    reviewStatus: "validated",
    sourceKind: "laboratory",
    source: profile.source,
    metric: "average-fps",
    fps: 88,
    preset: "Médio",
  };
  const result = discoverDesktop({
    catalog,
    revision,
    conditions,
    now,
    baseline: createAtlasRevision(),
  });
  expect(result?.games).toEqual(["cs2", "valorant"]);
  expect(result?.attributes).toMatchObject({
    composicao: ["Composição exata"],
    gpu: ["GeForce RTX 4060"],
    desempenho: ["CS2 · 1080p · Médio · 88 FPS"],
    finalidade: ["CS2 · 1080p · Mais FPS", "Valorant · 1080p · Mais FPS"],
  });
  profile.benchmark.revision = 2;
  const invalid = discoverDesktop({
    catalog,
    revision,
    conditions,
    now,
    baseline: createAtlasRevision(),
  });
  expect(invalid?.games).toEqual([]);
  expect(invalid?.attributes.desempenho).toBeUndefined();
  expect(invalid?.offers).toHaveLength(1);
});

it("não confunde montagem parcial identificada com peças separadas ou montagem não confirmada", () => {
  const { catalog, conditions, now } = createDesktopMarket("partial");
  const revision = createAtlasRevision();
  expect(
    discoverDesktop({ catalog, revision, conditions, now })?.offers,
  ).toHaveLength(1);
  const row = conditions[0];
  if (!row) throw new Error("Condição ausente");
  row.assembly = { status: "unconfirmed" };
  expect(
    discoverDesktop({ catalog, revision, conditions, now }),
  ).toBeUndefined();
});

it("ordena perfis, componentes e ofertas sem depender da ordem de entrada", () => {
  const { catalog, conditions, now } = createDesktopMarket("alternative");
  const input = {
    catalog,
    conditions,
    now,
    revision: createAtlasRevision(),
    baseline: createAtlasRevision(),
  };
  const before = discoverDesktop(input);
  catalog.models.reverse();
  catalog.offers.reverse();
  conditions.reverse();
  input.revision.composition.items.reverse();
  for (const model of catalog.models)
    if ("profiles" in model) model.profiles?.reverse();
  expect(discoverDesktop(input)).toEqual(before);
});

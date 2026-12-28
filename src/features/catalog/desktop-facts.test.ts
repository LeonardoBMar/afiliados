import { expect, it } from "vitest";
import { createAtlasRevision } from "@/mocks/desktop-revision";
import { createProductCatalog } from "@/mocks/products";
import { desktopFacts } from "./desktop-facts";
import { productCatalogSchema } from "./products";

it("mostra as peças e os slots usados sem extrapolar a expansão ou o desempenho", () => {
  const facts = desktopFacts(createProductCatalog(), createAtlasRevision());
  expect(facts.revision).toBe(1);
  expect(facts.components).toHaveLength(8);
  expect(facts.expansion).toContain("2 de 4");
  expect(facts.performance).not.toContain("CS2");
});

it("mantém a lacuna visível e não transfere a avaliação para uma composição variável", () => {
  const current = createAtlasRevision();
  const facts = desktopFacts(
    createProductCatalog(),
    {
      ...current,
      composition: {
        kind: "variable",
        items: current.composition.items.filter(
          (item) => item.role !== "graphics",
        ),
        gaps: [{ role: "graphics", kind: "variable" }],
      },
    },
    createAtlasRevision(),
  );
  expect(facts.components).toContainEqual({
    id: "gap-graphics",
    label: "GPU",
    value: "Modelo variável",
  });
  expect(facts.performance).not.toContain("CS2");
});
it("identifica perfis simulados apenas na revisão avaliada e não inventa medições", () => {
  const catalog = createProductCatalog();
  const performance = desktopFacts(
    catalog,
    createAtlasRevision(),
    createAtlasRevision(),
  ).performance;
  expect(performance).toMatch(/simulad.*CS2.*1080p.*Valorant/i);
  expect(performance).not.toMatch(/\d+ FPS/);
  expect(
    desktopFacts(
      catalog,
      { ...createAtlasRevision(), revision: 2 },
      createAtlasRevision(),
    ).performance,
  ).not.toContain("CS2");
});
it("mostra a média somente para a configuração medida", () => {
  const catalog = createProductCatalog();
  const model = catalog.models.find((item) => item.id === "atlas-g");
  if (!model || !("profiles" in model) || !model.profiles?.[0])
    throw new Error("Perfil do Atlas ausente");
  const profile = model.profiles[0];
  if (profile.purpose === "study-work")
    throw new Error("Perfil de jogo ausente");
  profile.benchmark = {
    configurationId: model.id,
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
  expect(
    desktopFacts(catalog, createAtlasRevision(), createAtlasRevision())
      .performance,
  ).toContain("88 FPS");
  profile.benchmark.revision = 2;
  expect(
    desktopFacts(catalog, createAtlasRevision(), createAtlasRevision())
      .performance,
  ).not.toContain("88 FPS");
});

it.each(["cotidiano", "multitarefa"])(
  "apresenta a justificativa de %s sem inventar FPS",
  (workload) => {
    const catalog = createProductCatalog();
    const profile = {
      purpose: "study-work",
      workload,
      rank: 1,
      rationale: "Memória para os aplicativos avaliados.",
      source: "https://referencia.example/trabalho",
    };
    const data = productCatalogSchema.parse({
      ...catalog,
      models: catalog.models.map((model) =>
        model.id === "atlas-g" ? { ...model, profiles: [profile] } : model,
      ),
    });
    const { performance } = desktopFacts(
      data,
      createAtlasRevision(),
      createAtlasRevision(),
    );
    expect(performance).toContain(workload);
    expect(performance).toContain(profile.rationale);
    expect(performance).not.toContain("FPS");
  },
);

import { expect, it } from "vitest";
import { evaluateComposition, inclusionSchema } from "./composition";
import { catalogSchema } from "./schemas";

const catalogSource = {
  kind: "manufacturer",
  reference: "Ficha da versão comercial da CPU",
};
const displaySource = { kind: "manual", reference: "Manual da placa, p. 3" };
const coolingSource = {
  kind: "manufacturer",
  reference: "Ficha térmica da CPU",
};
const cpu = {
  id: "cpu",
  hardwareRevision: "C1",
  role: "cpu",
  included: ["graphics", "cooling"],
  technical: { cooler: { state: "present", source: catalogSource } },
};
const board = { id: "board", hardwareRevision: "B1", role: "motherboard" };
const graphics = {
  cpu: { id: cpu.id, hardwareRevision: cpu.hardwareRevision },
  motherboard: { id: board.id, hardwareRevision: board.hardwareRevision },
  usable: true,
  source: displaySource,
};
const cooling = {
  cpu: graphics.cpu,
  adequate: true,
  source: coolingSource,
};
const inclusions = inclusionSchema.parse({ graphics, cooling });

const otherRequiredModels = [
  { id: "case", role: "case" },
  { id: "memory", role: "memory" },
  { id: "drive", role: "storage", subcategory: "ssd" },
  { id: "supply", role: "powerSupply" },
];
const dedicatedGraphics = { id: "gpu", role: "graphics" };
const chosenCooler = {
  id: "cooler",
  role: "cooling",
  subcategory: "air-cooler",
};
const fan = { id: "fan", role: "cooling", subcategory: "fan" };

function models(...selection: { id: string; role: string }[]) {
  return catalogSchema.parse({
    models: [...selection, ...otherRequiredModels].map((model) => ({
      name: model.id,
      familyId: model.id,
      status: "published",
      ...model,
    })),
    stores: [],
    configurations: [],
    offers: [],
  }).models;
}

it("confirma completude com vídeo utilizável e cooler incluído adequado", () => {
  const selection = models(cpu, board, fan);
  const result = evaluateComposition(selection, inclusions);

  expect(result).toMatchObject({
    complete: true,
    missing: [],
    integratedGraphics: true,
    includedCooling: true,
    graphicsEvidence: graphics,
    coolingEvidence: { ...cooling, inclusionSource: catalogSource },
  });
  expect(evaluateComposition(selection.toReversed(), inclusions)).toEqual(
    result,
  );
});

it("mantém as duas pendências com declarações de inclusão sem prova de uso", () => {
  expect(evaluateComposition(models(cpu, board, fan))).toMatchObject({
    complete: false,
    missing: ["graphics", "cooling"],
    integratedGraphics: false,
    includedCooling: false,
  });
});

it("mantém todas as funções pendentes quando a seleção está vazia", () => {
  expect(evaluateComposition([], inclusions)).toMatchObject({
    complete: false,
    missing: [
      "cpu",
      "motherboard",
      "memory",
      "storage",
      "powerSupply",
      "case",
      "graphics",
      "cooling",
    ],
  });
});

it("confirma vídeo com prova aplicável ao par, mesmo sem a tag de inclusão", () => {
  const unmarked = { ...cpu, included: ["cooling"] };
  const result = evaluateComposition(models(unmarked, board), inclusions);

  expect(result.integratedGraphics).toBe(true);
  expect(result.missing).toEqual([]);
});

it("exige presença do cooler na versão comercial mesmo com prova de adequação", () => {
  const replacement = {
    ...cpu,
    included: ["graphics"],
    technical: { cooler: { state: "absent", source: catalogSource } },
  };
  expect(
    evaluateComposition(models(replacement, board), inclusions),
  ).toMatchObject({
    missing: ["cooling"],
    includedCooling: false,
  });
});

it.each([
  { id: "another-cpu" },
  { hardwareRevision: "C2" },
  { hardwareRevision: undefined },
])(
  "descarta as provas após mudar o modelo ou a revisão da CPU para %j",
  (change) => {
    expect(
      evaluateComposition(models({ ...cpu, ...change }, board), inclusions),
    ).toMatchObject({
      missing: ["graphics", "cooling"],
      integratedGraphics: false,
      includedCooling: false,
    });
  },
);

it.each([
  { id: "another-board" },
  { hardwareRevision: "B2" },
  { hardwareRevision: undefined },
])(
  "reavalia apenas a inclusão do vídeo após mudar a placa para %j",
  (change) => {
    expect(
      evaluateComposition(models(cpu, { ...board, ...change }), inclusions),
    ).toMatchObject({
      missing: ["graphics"],
      integratedGraphics: false,
      includedCooling: true,
    });
  },
);

it("exige a placa do par para usar vídeo integrado", () => {
  expect(evaluateComposition(models(cpu), inclusions)).toMatchObject({
    missing: ["motherboard", "graphics"],
    integratedGraphics: false,
    includedCooling: true,
  });
});

it("usa peças escolhidas e volta às inclusões aplicáveis quando forem removidas", () => {
  const selection = models(cpu, board, dedicatedGraphics, chosenCooler, fan);
  const result = evaluateComposition(selection, inclusions);

  expect(result).toMatchObject({
    complete: true,
    missing: [],
    integratedGraphics: false,
    includedCooling: false,
  });
  expect(result.graphicsEvidence).toBeUndefined();
  expect(result.coolingEvidence).toBeUndefined();

  const afterRemoval = selection.filter(
    (model) =>
      model.id !== dedicatedGraphics.id && model.id !== chosenCooler.id,
  );
  expect(evaluateComposition(afterRemoval, inclusions)).toMatchObject({
    complete: true,
    integratedGraphics: true,
    includedCooling: true,
  });
});

it.each([
  { graphics: { ...graphics, usable: false } },
  { graphics: { ...graphics, motherboard: undefined } },
  { graphics: { ...graphics, source: { ...displaySource, reference: " " } } },
  { cooling: { ...cooling, adequate: false } },
  { cooling: { ...cooling, cpu: undefined } },
  { cooling: { ...cooling, source: undefined } },
])("rejeita evidência incompleta ou sem confirmação %j", (input) => {
  expect(inclusionSchema.safeParse(input).success).toBe(false);
});

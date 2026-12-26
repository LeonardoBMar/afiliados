import { describe, expect, it } from "vitest";
import {
  demandSchema,
  estimatePowerDemand,
  powerScenarioSchema,
} from "./power-demand";

const source = { kind: "manual", reference: "Ficha técnica, p. 4" } as const;
const scenario = powerScenarioSchema.parse({
  id: "render-v1",
  load: "Carga simultânea de renderização",
  methodology: {
    state: "validated",
    description: "Soma da demanda DC documentada sob a carga definida.",
    source,
  },
});

const measurement = demandSchema.parse({
  watts: 80,
  basis: "measured",
  scope: "unit",
  scenarioId: scenario.id,
  source,
});

const soldSet = demandSchema.parse({
  watts: 18.5,
  basis: "declared-limit",
  scope: "sold-set",
  scenarioId: scenario.id,
  source,
});

describe("estimatePowerDemand", () => {
  it("soma a demanda por unidade e por conjunto vendido com evidências", () => {
    const items = [
      { modelId: "gpu", quantity: 1, demand: measurement },
      { modelId: "fan-kit", quantity: 2, demand: soldSet },
    ];

    expect(estimatePowerDemand(scenario, items)).toEqual({
      coverage: "complete",
      watts: 117,
      missing: [],
      evidence: [
        { ...items[0], watts: 80 },
        { ...items[1], watts: 37 },
      ],
    });
  });

  it("qualifica o subtotal quando faltam dados da carga escolhida", () => {
    const estimate = {
      ...measurement,
      basis: "conservative-estimate",
    } as const;
    const items = [
      { modelId: "cpu", quantity: 1, demand: estimate },
      { modelId: "board", quantity: 1 },
      {
        modelId: "drive",
        quantity: 1,
        demand: { ...measurement, scenarioId: "idle-v1" },
      },
    ];

    expect(estimatePowerDemand(scenario, items)).toEqual({
      coverage: "partial",
      watts: 80,
      missing: ["board", "drive"],
      evidence: [{ ...items[0], watts: 80 }],
    });
  });

  it("devolve demanda indisponível sem nenhuma evidência aplicável", () => {
    expect(
      estimatePowerDemand(scenario, [{ modelId: "board", quantity: 1 }]),
    ).toEqual({ coverage: "unavailable", missing: ["board"], evidence: [] });
    expect(estimatePowerDemand(scenario, [])).toEqual({
      coverage: "unavailable",
      missing: [],
      evidence: [],
    });
  });

  it("devolve demanda indisponível sob metodologia não verificada", () => {
    const unverified = powerScenarioSchema.parse({
      ...scenario,
      methodology: { state: "unverified" },
    });

    expect(
      estimatePowerDemand(unverified, [
        { modelId: "gpu", quantity: 1, demand: measurement },
      ]),
    ).toEqual({ coverage: "unavailable", missing: ["gpu"], evidence: [] });
  });

  it("considera zero watt quando a evidência o declara", () => {
    const demand = demandSchema.parse({ ...measurement, watts: 0 });

    expect(
      estimatePowerDemand(scenario, [{ modelId: "fan", quantity: 1, demand }]),
    ).toMatchObject({ coverage: "complete", watts: 0, missing: [] });
  });
});

describe("contratos da demanda elétrica", () => {
  it.each([
    { basis: "tdp" },
    { watts: Infinity },
    { watts: -1 },
    { scenarioId: " " },
    { source: undefined },
    { scope: "unknown" },
  ])("rejeita evidência sem uma base aplicável: %o", (invalid) => {
    expect(demandSchema.safeParse({ ...measurement, ...invalid }).success).toBe(
      false,
    );
  });

  it.each([{ description: " " }, { source: undefined }])(
    "exige fundamentação da metodologia validada: %o",
    (invalid) => {
      expect(
        powerScenarioSchema.safeParse({
          ...scenario,
          methodology: { ...scenario.methodology, ...invalid },
        }).success,
      ).toBe(false);
    },
  );
});
it("rejeita subtotal fora do intervalo numérico em vez de divulgar consumo infinito", () => {
  expect(() =>
    estimatePowerDemand(scenario, [
      {
        modelId: "x",
        quantity: 2,
        demand: { ...measurement, watts: Number.MAX_VALUE },
      },
    ]),
  ).toThrow();
});
it("preserva o limite exato com três ventoinhas de 5,4 W e uma bomba de 13,8 W", () => {
  expect(
    estimatePowerDemand(scenario, [
      { modelId: "fan", quantity: 3, demand: { ...measurement, watts: 5.4 } },
      { modelId: "pump", quantity: 1, demand: { ...measurement, watts: 13.8 } },
    ]).watts,
  ).toBe(30);
});

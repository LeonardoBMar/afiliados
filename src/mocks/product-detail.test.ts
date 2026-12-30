import { expect, it } from "vitest";
import { createWorkbenchSlice } from "./product-detail";

it("limita os dados de potência aos modelos solicitados na Bancada", () => {
  const { power } = createWorkbenchSlice(new Set(["arc-hub"]));

  expect(power.components).toEqual({});
  expect(Object.keys(power.accessories)).toEqual(["arc-hub"]);
  const cpu = createWorkbenchSlice(new Set(["cpu"]));
  expect(cpu.power.components).toMatchObject({ cpu: { watts: 65 } });
  expect(cpu.power.accessories).toEqual({});
});

it("isola a metodologia de potência entre chamadas da Bancada", () => {
  const ids = new Set(["cpu"]);
  const { power } = createWorkbenchSlice(ids);
  power.scenario.methodology.state = "unknown";

  expect(createWorkbenchSlice(ids).power.scenario.methodology.state).toBe(
    "validated",
  );
});

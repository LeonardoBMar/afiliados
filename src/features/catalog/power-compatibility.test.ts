import { expect, it } from "vitest";
import { checkPowerCompatibility } from "./power-compatibility";

const source = { kind: "manual", reference: "Simulação técnica, revisão A" };
const scenario = {
  id: "peak",
  load: "Carga simultânea de CPU e GPU",
  methodology: {
    state: "validated",
    description: "Estimativa conservadora documentada para a seleção",
    source,
  },
};
const power = { value: 500, unit: "W", source };
const supply = {
  id: "psu",
  role: "powerSupply",
  technical: { power },
  inventory: { source, cables: [] },
};
const demand = {
  watts: 150,
  basis: "conservative-estimate",
  scope: "unit",
  scenarioId: "peak",
  source,
};
const cpu = { model: { id: "cpu", role: "cpu" }, quantity: 1, demand };
const gpu = {
  model: { id: "gpu", role: "graphics" },
  quantity: 1,
  demand: { ...demand, watts: 270, basis: "measured" },
  owned: true,
};
const sizing = {
  scenarioId: "peak",
  watts: 500,
  source,
  items: [
    { modelId: "cpu", quantity: 1 },
    { modelId: "gpu", quantity: 1 },
  ],
};
const selection = { scenario, supply, items: [cpu, gpu], sizing };
it.each([
  [499, "attention"],
  [500, "satisfied"],
  [501, "satisfied"],
] as const)(
  "verifica dimensionamento em %i W sem confundir consumo e recomendação",
  (value, status) => {
    const result = checkPowerCompatibility({
      ...selection,
      supply: { ...supply, technical: { power: { ...power, value } } },
    });
    expect(result).toMatchObject({
      ruleId: "power-supply",
      version: 1,
      scenario,
      demand: { coverage: "complete", watts: 420 },
      nominal: { value, unit: "W", source },
      sizing: { watts: 500, source },
      capacity: { status },
      quality: "unverified",
    });
  },
);
it("não reaproveita recomendação quando a seleção ou o cenário mudam", () => {
  for (const changed of [
    { ...sizing, scenarioId: "idle" },
    { ...sizing, items: [{ modelId: "cpu", quantity: 2 }] },
  ]) {
    const result = checkPowerCompatibility({ ...selection, sizing: changed });
    expect(result.sizing).toBeUndefined();
    expect(result.capacity.status).toBe("unverified");
  }
});
it("preserva a demanda dos itens já possuídos sem reagir à oferta ou à ordem", () => {
  const changed = { ...gpu, owned: false, offer: { priceCents: 100 } };
  expect(
    checkPowerCompatibility({ ...selection, items: [changed, cpu] }),
  ).toEqual(checkPowerCompatibility(selection));
});
it("não garante capacidade com demanda parcial ou metodologia sem validação", () => {
  const result = checkPowerCompatibility({
    ...selection,
    items: [cpu, { ...gpu, demand: undefined }],
  });
  expect(result.demand).toMatchObject({
    coverage: "partial",
    watts: 150,
    missing: ["gpu"],
  });
  expect(result.capacity.status).toBe("unverified");
  const unverified = checkPowerCompatibility({
    ...selection,
    scenario: { ...scenario, methodology: { state: "unverified" } },
  });
  expect(unverified.demand.coverage).toBe("unavailable");
  expect(unverified.capacity.status).toBe("unverified");
});
it("não confirma potência inferior à demanda mesmo com recomendação menor", () => {
  const result = checkPowerCompatibility({
    ...selection,
    sizing: { ...sizing, watts: 390 },
    supply: { ...supply, technical: { power: { ...power, value: 400 } } },
  });
  expect(result.capacity).toMatchObject({
    status: "conflict",
    reason: "below-demand",
  });
});
it("não soma uma segunda vez bomba e ventoinhas cobertas pelo conjunto", () => {
  const cooler = {
    model: { id: "aio", role: "cooling" },
    quantity: 1,
    demand: { ...demand, scope: "sold-set", watts: 24 },
  };
  const fans = {
    model: { id: "fans", role: "cooling" },
    quantity: 2,
    demand: { ...demand, watts: 5 },
    includedIn: { modelId: "aio", source },
  };
  const pump = {
    model: { id: "pump", role: "cooling" },
    quantity: 1,
    includedIn: { modelId: "aio", source },
  };
  const result = checkPowerCompatibility({
    scenario,
    items: [fans, pump, cooler],
  });
  expect(result.demand).toMatchObject({ coverage: "complete", watts: 24 });
  expect(result.capacity.status).toBe("pending");
  expect(() => checkPowerCompatibility({ scenario, items: [fans] })).toThrow();
});
it("soma kits vendidos e periféricos sem multiplicar o consumo pelos módulos internos", () => {
  const memory = {
    model: { id: "kit", role: "memory", unitsPerKit: 2, kitSource: source },
    quantity: 2,
    demand: { ...demand, scope: "sold-set", watts: 10 },
  };
  const other = {
    model: { id: "usb", role: "accessory" },
    quantity: 1,
    demand: { ...demand, watts: 5 },
  };
  const result = checkPowerCompatibility({ scenario, items: [other, memory] });
  expect(result.demand).toMatchObject({
    watts: 25,
    evidence: [
      {
        modelId: "kit",
        quantity: 2,
        unitsPerKit: 2,
        kitSource: source,
        watts: 20,
      },
      { modelId: "usb", quantity: 1, watts: 5 },
    ],
  });
});
it("mantém o conflito da GPU mesmo com watts suficientes", () => {
  const requirements = {
    source,
    connectors: [{ standard: "pcie-8", quantity: 1 }],
  };
  const result = checkPowerCompatibility({
    ...selection,
    items: [cpu, { ...gpu, requirements }],
  });
  expect(result.capacity.status).toBe("satisfied");
  expect(result.connections).toContainEqual(
    expect.objectContaining({ requirement: "gpu-power", status: "conflict" }),
  );
});
it("reutiliza o formato de BAN04 para exigir SATA só dos discos de baia", () => {
  const storage = {
    model: {
      id: "ssd",
      role: "storage",
      technical: { connection: { format: "2.5", interface: "SATA", source } },
    },
    quantity: 2,
    demand: { ...demand, watts: 5 },
  };
  const result = checkPowerCompatibility({
    scenario,
    supply,
    items: [storage],
  });
  expect(result.connections).toContainEqual(
    expect.objectContaining({ requirement: "sata-power", status: "conflict" }),
  );
  const slot = {
    ...storage,
    model: {
      ...storage.model,
      technical: { connection: { format: "M.2 2280", source } },
    },
  };
  const other = checkPowerCompatibility({ scenario, supply, items: [slot] });
  expect(other.connections.some((c) => c.status === "conflict")).toBe(false);
});
it.each([
  { unitsPerKit: 2 },
  { kitSource: source },
  { unitsPerKit: 2, kitSource: { ...source, reference: " " } },
])(
  "não confirma consumo unitário com evidência incompleta de kit: %o",
  (kit) => {
    const item = {
      model: { id: "kit", role: "memory", ...kit },
      quantity: 2,
      demand: { ...demand, watts: 5 },
    };
    const result = checkPowerCompatibility({ scenario, items: [item] });
    expect(result.demand).toEqual({
      coverage: "unavailable",
      missing: ["kit"],
      evidence: [],
    });
  },
);
it("preserva a quantidade comercial e a evidência ao somar o consumo dos módulos", () => {
  const kitSource = { kind: "manufacturer", reference: "Ficha do kit" };
  const item = {
    model: { id: "kit", role: "memory", unitsPerKit: 3, kitSource },
    quantity: 2,
    demand: { ...demand, watts: 5 },
  };
  const result = checkPowerCompatibility({ scenario, items: [item] });
  expect(result.demand).toEqual({
    coverage: "complete",
    watts: 30,
    missing: [],
    evidence: [
      {
        modelId: "kit",
        quantity: 2,
        unitsPerKit: 3,
        kitSource,
        demand: item.demand,
        watts: 30,
      },
    ],
  });
});
it("mantém conflito quando o subtotal conhecido já excede a potência nominal", () => {
  const result = checkPowerCompatibility({
    scenario,
    supply,
    items: [
      { ...cpu, demand: undefined },
      { ...gpu, demand: { ...gpu.demand, watts: 501 } },
    ],
  });
  expect(result.capacity.status).toBe("conflict");
});
it("não deduz adequação da certificação de eficiência", () => {
  const result = checkPowerCompatibility({
    ...selection,
    supply: { ...supply, technical: { efficiency: "80 PLUS" } },
  });
  expect(result.quality).toBe("unverified");
  expect(result.capacity).toMatchObject({
    status: "unverified",
    reason: "unknown-nominal",
  });
});

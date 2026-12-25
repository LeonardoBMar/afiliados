import { expect, it } from "vitest";
import { checkMemorySupport } from "./memory-support";

const source = { kind: "manual", reference: "Manual da placa, p. 7" };
const cpuSource = { kind: "manufacturer", reference: "Controlador da CPU" };
const support = {
  generations: ["DDR5"],
  formats: ["DIMM"],
  types: ["UDIMM"],
  maxCapacityGb: 64,
  maxModuleGb: 16,
  maxModules: 4,
  source,
};
const cpu = {
  id: "cpu",
  role: "cpu",
  technical: { memorySupport: { ...support, source: cpuSource } },
};
const motherboard = {
  id: "board",
  role: "motherboard",
  technical: {
    memorySupport: support,
    memorySlots: { value: 4, unit: "slots", source },
  },
};
const kitSource = { kind: "manufacturer", reference: "Ficha do kit" };
const technical = {
  generation: { value: "DDR5", source: kitSource },
  format: { value: "DIMM", source: kitSource },
  type: { value: "UDIMM", source: kitSource },
  moduleCapacity: { value: 16, unit: "GB", source: kitSource },
  transferRate: { value: 5600, unit: "MT/s", source: kitSource },
};
const model = {
  id: "kit",
  role: "memory",
  unitsPerKit: 2,
  kitSource,
  technical,
};
const selection = { cpu, motherboard, memory: [{ model, quantity: 2 }] };

it("preserva excesso comprovado e aponta cobertura parcial com um módulo desconhecido", () => {
  const board = {
    ...motherboard,
    technical: { memorySupport: { ...support, maxCapacityGb: 24 } },
  };
  const result = checkMemorySupport({
    motherboard: board,
    memory: [
      { model, quantity: 1 },
      { model: { id: "unknown", role: "memory" }, quantity: 1 },
    ],
  });
  expect(result.totalGb).toBeUndefined();
  expect(result.checks[0]).toMatchObject({
    status: "conflict",
    reasons: ["total-capacity"],
    unverified: expect.arrayContaining(["generation", "module-capacity"]),
  });
});

it.each([
  ["JEDEC", "Sem XMP", 0],
  ["XMP", "XMP3.0", 1],
] as const)(
  "usa o perfil estruturado %s independente do texto da ficha",
  (value, label, count) => {
    const profile = { value, label, source: kitSource };
    const profiledKit = { ...model, technical: { ...technical, profile } };
    expect(
      checkMemorySupport({
        ...selection,
        memory: [{ model: profiledKit, quantity: 1 }],
      }).warnings,
    ).toHaveLength(count);
  },
);

it("não confunde o padrão JEDEC com um perfil XMP ou EXPO", () => {
  const profile = { value: "JEDEC", source: kitSource };
  const standard = { ...model, technical: { ...technical, profile } };
  expect(
    checkMemorySupport({
      ...selection,
      memory: [{ model: standard, quantity: 1 }],
    }).warnings,
  ).toEqual([]);
});

it("verifica limites exatos da placa e do controlador sem repetir o diagnóstico de slots", () => {
  const result = checkMemorySupport(selection);
  expect(result).toMatchObject({
    totalGb: 64,
    requiredSlots: 4,
    checks: [
      {
        modelId: "board",
        status: "satisfied",
        action: "none",
        limits: { source },
      },
      {
        modelId: "cpu",
        status: "satisfied",
        action: "none",
        limits: { source: cpuSource },
      },
    ],
  });
  expect(result.memory[0]).toMatchObject({
    modelId: "kit",
    quantity: 2,
    slots: 4,
    technical: { moduleCapacity: technical.moduleCapacity },
  });
});
it.each([
  [{ generations: ["DDR4"] }, "generation"],
  [{ formats: ["SO-DIMM"] }, "format"],
  [{ types: ["RDIMM"] }, "type"],
  [{ maxCapacityGb: 63 }, "total-capacity"],
  [{ maxModuleGb: 8 }, "module-capacity"],
  [{ maxModules: 2 }, "module-count"],
])("detecta restrição documentada %j do controlador", (patch, reason) => {
  const controller = {
    ...cpu,
    technical: { memorySupport: { ...support, ...patch, source: cpuSource } },
  };
  const result = checkMemorySupport({ ...selection, cpu: controller });
  expect(result.checks[1]).toMatchObject({
    status: "conflict",
    reasons: [reason],
    action: "review-memory-selection",
    limits: { source: cpuSource },
  });
});
it("separa incompatibilidade da placa, dados incompletos e peças ausentes", () => {
  const board = {
    ...motherboard,
    technical: { memorySupport: { generations: ["DDR4"], source } },
  };
  expect(
    checkMemorySupport({ ...selection, motherboard: board }).checks[0],
  ).toMatchObject({ status: "conflict", reasons: ["generation"] });
  const unknown = { ...model, kitSource: undefined };
  const partial = checkMemorySupport({
    ...selection,
    memory: [{ model: unknown, quantity: 2 }],
  });
  expect(partial.totalGb).toBeUndefined();
  expect(partial.checks[0]).toMatchObject({
    status: "unverified",
    action: "check-memory-specifications",
  });
  expect(checkMemorySupport({}).checks[0]).toMatchObject({ status: "pending" });
  expect(() =>
    checkMemorySupport({ ...selection, cpu: { ...cpu, id: "kit" } }),
  ).toThrow();
});

it("avisa sobre mistura, perfil e taxa acima do limite com quatro módulos", () => {
  const other = {
    ...model,
    id: "kit-b",
    technical: {
      ...technical,
      profile: { value: "EXPO", source: kitSource },
      transferRate: { value: 6000, unit: "MT/s", source: kitSource },
    },
  };
  const population = { fromModules: 4, maxRateMts: 4800 };
  const controller = {
    ...cpu,
    technical: {
      memorySupport: { ...cpu.technical.memorySupport, population },
    },
  };
  const result = checkMemorySupport({
    ...selection,
    cpu: controller,
    memory: [
      { model, quantity: 1 },
      { model: other, quantity: 1 },
    ],
  });
  expect(result.warnings).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        status: "attention",
        reason: "mixed-kits",
        action: "check-matched-kit",
      }),
      expect.objectContaining({
        reason: "mixed-transfer-rates",
        action: "check-common-rate",
      }),
      expect.objectContaining({
        reason: "profile-unverified",
        action: "verify-profile",
      }),
      expect.objectContaining({
        reason: "population-rate-limit",
        modelId: "cpu",
        source: cpuSource,
        action: "check-population-table",
      }),
    ]),
  );
  expect(result.checks[1]).toMatchObject({ status: "satisfied" });
});
it("não transforma uma lista incompleta em conflito nem garante a velocidade", () => {
  const memory = [
    {
      model: {
        ...model,
        technical: {
          ...technical,
          profile: { value: "XMP", source: kitSource },
        },
      },
      quantity: 1,
    },
  ];
  const result = checkMemorySupport({ ...selection, memory });
  expect(result.warnings).toEqual([
    expect.objectContaining({ reason: "profile-unverified" }),
  ]);
  expect(result.checks.map((check) => check.status)).toEqual([
    "satisfied",
    "satisfied",
  ]);
});
it("não gera alertas de frequência por quatro módulos dentro do limite documentado", () => {
  const board = {
    ...motherboard,
    technical: {
      ...motherboard.technical,
      memorySupport: {
        ...support,
        population: { fromModules: 4, maxRateMts: 5600 },
      },
    },
  };
  const result = checkMemorySupport({ ...selection, motherboard: board });
  expect(result.warnings.map((w) => w.reason)).toEqual(["mixed-kits"]);
});

it("preserva o conflito de geração quando outro dado do módulo não tem fonte", () => {
  const partial = {
    ...model,
    technical: {
      ...technical,
      generation: { value: "DDR4", source: kitSource },
      transferRate: { value: 6000, unit: "MT/s" },
    },
  };
  const result = checkMemorySupport({
    ...selection,
    memory: [{ model: partial, quantity: 1 }],
  });
  expect(result.checks[0]).toMatchObject({
    status: "conflict",
    reasons: ["generation"],
  });
  expect(result.totalGb).toBe(32);
});
it("não confirma limites sem fonte, mesmo com um único kit", () => {
  const board = {
    ...motherboard,
    technical: { memorySupport: { ...support, source: undefined } },
  };
  expect(
    checkMemorySupport({ ...selection, motherboard: board }).checks[0],
  ).toMatchObject({ status: "unverified", reasons: ["insufficient-evidence"] });
});

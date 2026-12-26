import { createCatalog } from "@/mocks/catalog";
import { expect, it } from "vitest";
import { evaluateBuildCompatibility } from "./build-evaluation";

const source = { kind: "manual", reference: "Manual do modelo" };
function item(role: string, fields: object = {}, quantity = 1) {
  return {
    model: {
      role,
      id: role,
      name: role,
      familyId: role,
      status: "published",
      ...fields,
    },
    quantity,
  };
}
const cpu = item("cpu", {
  included: ["cooling", "graphics"],
  technical: {
    socket: { value: "AM5", source },
    cooler: { state: "present", source },
  },
});
const board = item("motherboard", {
  hardwareRevision: "1",
  technical: {
    socket: { value: "AM4", source },
    memorySlots: { value: 2, unit: "slots", source },
  },
});
const kit = item(
  "memory",
  {
    unitsPerKit: 2,
    kitSource: source,
    technical: { moduleCapacity: { value: 8, unit: "GB", source } },
  },
  2,
);
const items = [
  cpu,
  board,
  kit,
  item("storage", { subcategory: "ssd" }),
  item("case"),
  item("powerSupply"),
];
const inclusions = {
  graphics: {
    cpu: { id: "cpu" },
    motherboard: { id: "motherboard", hardwareRevision: "1" },
    usable: true,
    source,
  },
  cooling: { cpu: { id: "cpu" }, adequate: true, source },
};
it("conta cada conflito uma vez e referencia os dois na placa reaproveitada", () => {
  const result = evaluateBuildCompatibility({ items, inclusions });
  expect(result.summary).toEqual({
    status: "conflict",
    conflicts: 2,
    partial: true,
  });
  expect(result.evidence.memory).toMatchObject({
    totalGb: 32,
    requiredSlots: 4,
  });
  expect(result.composition.complete).toBe(true);
  const conflicts = result.occurrences.filter(
    (check) => check.status === "conflict",
  );
  expect(conflicts.map((check) => check.ruleId)).toEqual([
    "cpu-motherboard-socket",
    "motherboard-memory-slots",
  ]);
  for (const check of conflicts) {
    expect(check.action).not.toBe("none");
    expect(
      result.lines
        .filter((line) => line.occurrenceIds.includes(check.id))
        .map((line) => line.modelId),
    ).toEqual(check.modelIds);
    expect(check.modelIds).toContain("motherboard");
  }
  expect(
    result.occurrences.some(
      (check) =>
        check.requirement.startsWith("gpu-") ||
        check.requirement === "thermal-support",
    ),
  ).toBe(false);
  for (const order of [
    [...items].reverse(),
    [kit, board, cpu, ...items.slice(3)],
  ]) {
    expect(
      evaluateBuildCompatibility({
        items: order.map((row) => ({
          ...row,
          owned: true,
          stock: 0,
          priceCents: 300,
        })),
        inclusions,
      }),
    ).toEqual(result);
  }
});
it("distingue espera por uma peça da falta de evidência sobre uma peça presente", () => {
  const empty = evaluateBuildCompatibility({ items: [] });
  expect(empty.summary.status).toBe("pending");
  expect(empty.evidence.socket.status).toBe("pending");
  const partial = evaluateBuildCompatibility({ items });
  expect(partial.composition.missing).toEqual(
    expect.arrayContaining(["graphics", "cooling"]),
  );
  expect(partial.evidence.cpuSupport.status).toBe("unverified");
  expect(partial.evidence.power.quality).toBe("unverified");
  expect(partial.occurrences.some((check) => check.status === "pending")).toBe(
    true,
  );
});
it("rejeita duplicação de modelo e quantidade em posição única", () => {
  for (const selection of [
    [kit, kit],
    [cpu, item("cpu", { id: "other" })],
    [{ ...board, quantity: 2 }],
  ]) {
    expect(() => evaluateBuildCompatibility({ items: selection })).toThrow();
  }
});

it("aplica a BIOS informada apenas à revisão reaproveitada", () => {
  const motherboard = item("motherboard", {
    hardwareRevision: "1",
    technical: {
      socket: { state: "unknown" },
      chipset: { value: "B550", source },
    },
  });
  const support = {
    cpuId: "cpu",
    motherboardId: "motherboard",
    hardwareRevision: "1",
    chipset: "B550",
    source,
    supported: true,
    minimumBios: "F9",
    releaseOrder: ["F2", "F9", "F10"],
  };
  const input = { items: [cpu, motherboard], support };
  expect(evaluateBuildCompatibility(input).summary).toMatchObject({
    status: "attention",
    partial: true,
  });
  const ownedBoard = {
    motherboardId: "motherboard",
    hardwareRevision: "1",
    version: "F10",
    source: "owner",
  };
  expect(
    evaluateBuildCompatibility({ ...input, ownedBoard }).evidence.cpuSupport
      .status,
  ).toBe("satisfied");
});
it("distingue alimentação SATA de falta de baia e mantém as fontes", () => {
  const drive = {
    ...item("storage", {
      subcategory: "ssd",
      technical: {
        connection: { format: "2.5", interface: "SATA", source },
        protocol: { value: "SATA", source },
      },
    }),
    demand: {
      scenarioId: "peak",
      watts: 10,
      scope: "unit",
      basis: "measured",
      source,
    },
  };
  const supply = {
    ...item("powerSupply", {
      technical: { power: { value: 500, unit: "W", source } },
    }),
    inventory: { source, cables: [] },
  };
  const box = item("case", {
    technical: {
      boardFormat: { state: "unknown" },
      storageBays: { source, bays: [{ id: "bay", formats: ["3.5"] }] },
    },
  });
  const result = evaluateBuildCompatibility({
    items: [box, drive, supply, board],
    scenario: {
      id: "peak",
      load: "Pico",
      methodology: { state: "validated", description: "Teste", source },
    },
  });
  expect(result.summary.conflicts).toBe(2);
  expect(
    result.occurrences.find((check) => check.ruleId === "storage-connections")
      ?.modelIds,
  ).toEqual(["case", "storage"]);
  expect(result.evidence.storage.status).toBe("conflict");
  expect(result.evidence.power.connections).toContainEqual(
    expect.objectContaining({
      status: "conflict",
      modelIds: expect.arrayContaining(["powerSupply", "storage"]),
    }),
  );
  expect(result.evidence.power.nominal?.source).toEqual(source);
});
it("distingue duas posições da mesma ventoinha e marca montagem incompleta", () => {
  const fan = item("cooling", { subcategory: "fan" }, 2);
  const mounts = ["top", "front"].map((position) => ({
    position,
    origin: "additional",
    connection: "board",
  }));
  const result = evaluateBuildCompatibility({
    items: [{ ...fan, mounts }, board],
  });
  expect(
    new Set(result.occurrences.map((check) => check.position).filter(Boolean)),
  ).toEqual(new Set(["front", "top"]));
  expect(
    evaluateBuildCompatibility({ items: [fan] }).occurrences,
  ).toContainEqual(
    expect.objectContaining({
      requirement: "fan-placement",
      status: "unverified",
    }),
  );
});
it("aceita modelos publicados do catálogo sem inventar evidências para os inclusos", () => {
  const models = createCatalog().models;
  const rows = [
    ...new Map(models.map((model) => [model.role, model])).values(),
  ].map((model) => ({ model, quantity: 1 }));
  const result = evaluateBuildCompatibility({ items: rows });
  expect(result.lines).toHaveLength(rows.length);
  expect(result.summary.partial).toBe(true);
});
it("rejeita nome incorreto de evidência na entrada", () => {
  expect(() =>
    evaluateBuildCompatibility({ items, inclusion: inclusions }),
  ).toThrow();
});
it("marca apenas o módulo DDR5 e seu perfil na placa DDR4", () => {
  const compatible = item("memory", {
    id: "ddr4",
    technical: { generation: { value: "DDR4", source } },
  });
  const other = item("memory", {
    id: "ddr5",
    technical: {
      generation: { value: "DDR5", source },
      profile: { value: "XMP", source },
    },
  });
  const target = item("motherboard", {
    technical: {
      socket: { state: "unknown" },
      memorySupport: { source, generations: ["DDR4"] },
    },
  });
  const rows = [target, compatible, other];
  const result = evaluateBuildCompatibility({ items: rows });
  expect(
    result.occurrences.find((o) => o.reason === "generation")?.modelIds,
  ).toEqual(["ddr5", "motherboard"]);
  expect(
    result.occurrences.find((o) => o.reason === "profile-unverified")?.modelIds,
  ).toEqual(["ddr5"]);
  expect(evaluateBuildCompatibility({ items: rows.reverse() })).toEqual(result);
});
it.each([
  [280, "unverified"],
  [340, "conflict"],
  [undefined, "unverified"],
] as const)(
  "preserva a medição de %s mm com posição de ventoinha desconhecida",
  (lengthMm, status) => {
    const rows = [
      item("case", {
        technical: {
          boardFormat: { state: "unknown" },
          fit: { source, gpuLengthMm: 320 },
        },
      }),
      item("graphics", {
        technical: {
          videoMemory: { state: "unknown" },
          fit: { source, lengthMm },
        },
      }),
      item("cooling", { subcategory: "fan" }),
    ];
    const result = evaluateBuildCompatibility({ items: rows });
    expect(
      result.evidence.physical.checks.find(
        (c) => c.requirement === "gpu-length",
      ),
    ).toMatchObject({ status, value: lengthMm, limit: 320 });
    if (lengthMm === 280)
      expect(
        result.occurrences.find((c) => c.requirement === "gpu-length")
          ?.modelIds,
      ).toEqual(["case", "cooling", "graphics"]);
    expect(evaluateBuildCompatibility({ items: rows.reverse() })).toEqual(
      result,
    );
  },
);
it("associa falta de porta à placa e ao disco", () => {
  const rows = [
    item("motherboard", {
      technical: {
        socket: { state: "unknown" },
        storagePorts: { source, ports: [] },
      },
    }),
    item("storage", { subcategory: "ssd" }),
    item("case"),
  ];
  const result = evaluateBuildCompatibility({ items: rows });
  expect(
    result.occurrences.find((c) => c.requirement === "storage-allocation"),
  ).toMatchObject({ status: "conflict", modelIds: ["motherboard", "storage"] });
  expect(evaluateBuildCompatibility({ items: rows.reverse() })).toEqual(result);
});

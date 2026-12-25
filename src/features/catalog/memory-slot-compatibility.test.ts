import { expect, it } from "vitest";
import { checkMemorySlotCompatibility } from "./memory-slot-compatibility";

const boardSource = { kind: "manual", reference: "Manual da placa, p. 6" };
const kitSource = { kind: "manufacturer", reference: "Ficha do kit" };
const memorySlots = { value: 2, unit: "slots", source: boardSource };
const motherboard = {
  id: "board-a",
  role: "motherboard",
  technical: { memorySlots },
};
const kit = { id: "kit-a", role: "memory", unitsPerKit: 2, kitSource };
const singleModule = { id: "module-a", role: "memory" };

it("conta os slots mesmo que a capacidade total exceda o intervalo seguro", () => {
  const moduleCapacity = {
    value: Number.MAX_SAFE_INTEGER,
    unit: "GB",
    source: kitSource,
  };
  const model = { ...kit, technical: { moduleCapacity } };
  expect(
    checkMemorySlotCompatibility({
      motherboard,
      memory: [{ model, quantity: 1 }],
    }).requiredSlots,
  ).toBe(2);
});

it("registra um único conflito quando dois kits ocupam quatro slots em uma placa de dois slots", () => {
  expect(
    checkMemorySlotCompatibility({
      motherboard,
      memory: [{ model: kit, quantity: 2 }],
    }),
  ).toEqual({
    ruleId: "motherboard-memory-slots",
    version: 1,
    requirement: "enough-physical-memory-slots",
    motherboard: { modelId: "board-a", memorySlots },
    memory: [
      {
        modelId: "kit-a",
        quantity: 2,
        unitsPerKit: 2,
        kitSource,
        slots: 4,
      },
    ],
    requiredSlots: 4,
    status: "conflict",
    reason: "insufficient-memory-slots",
    action: "reduce-memory-modules-or-change-motherboard",
  });
});

it("soma kits diferentes e módulos avulsos até o limite exato de slots", () => {
  const board = {
    ...motherboard,
    technical: { memorySlots: { ...memorySlots, value: 6 } },
  };
  expect(
    checkMemorySlotCompatibility({
      motherboard: board,
      memory: [
        { model: kit, quantity: 1 },
        { model: { ...kit, id: "kit-b", unitsPerKit: 3 }, quantity: 1 },
        { model: singleModule, quantity: 1 },
      ],
    }),
  ).toMatchObject({
    status: "satisfied",
    reason: "enough-memory-slots",
    requiredSlots: 6,
    memory: [
      { modelId: "kit-a", slots: 2 },
      { modelId: "kit-b", slots: 3 },
      { modelId: "module-a", slots: 1 },
    ],
  });
});

it("detecta excesso em uma placa com zero slots documentados", () => {
  const board = {
    ...motherboard,
    technical: { memorySlots: { ...memorySlots, value: 0 } },
  };
  expect(
    checkMemorySlotCompatibility({
      motherboard: board,
      memory: [{ model: singleModule, quantity: 1 }],
    }),
  ).toMatchObject({ status: "conflict", requiredSlots: 1 });
});

it.each([
  { memory: [{ model: singleModule, quantity: 1 }] },
  { motherboard, memory: [] },
])("aguarda a seleção da peça ausente em %j", (selection) => {
  expect(checkMemorySlotCompatibility(selection)).toMatchObject({
    status: "pending",
    reason: "missing-component",
    action: "select-missing-components",
  });
});

it.each([
  undefined,
  { state: "unknown", source: boardSource },
  { value: 2, unit: "slots" },
  { ...memorySlots, value: 2.5 },
])(
  "não infere a contagem de slots pelo título quando a ficha contém %j",
  (fact) => {
    const board = {
      ...motherboard,
      name: "Placa-mãe com 2 slots de memória",
      technical: { memorySlots: fact },
    };
    expect(
      checkMemorySlotCompatibility({
        motherboard: board,
        memory: [{ model: kit, quantity: 2 }],
      }),
    ).toMatchObject({
      status: "unverified",
      reason: "insufficient-evidence",
      requiredSlots: 4,
      motherboard: {
        modelId: "board-a",
        memorySlots: fact && "state" in fact ? fact : undefined,
      },
    });
  },
);

it.each([undefined, { ...kitSource, reference: " " }])(
  "não conta os módulos de um kit sem evidência válida %j",
  (source) => {
    expect(
      checkMemorySlotCompatibility({
        motherboard,
        memory: [
          { model: singleModule, quantity: 1 },
          { model: { ...kit, kitSource: source }, quantity: 2 },
        ],
      }),
    ).toMatchObject({
      status: "unverified",
      reason: "insufficient-evidence",
      requiredSlots: undefined,
      memory: [{ slots: 1 }, { modelId: "kit-a", slots: undefined }],
    });
  },
);

it.each(
  [
    [{ model: singleModule, quantity: 0 }],
    [{ model: singleModule, quantity: 1.5 }],
    [{ model: { ...kit, unitsPerKit: 1 }, quantity: 1 }],
    [{ model: kit, quantity: Number.MAX_SAFE_INTEGER }],
    [
      { model: singleModule, quantity: Number.MAX_SAFE_INTEGER },
      { model: { ...singleModule, id: "module-b" }, quantity: 1 },
    ],
    [
      { model: singleModule, quantity: 1 },
      { model: singleModule, quantity: 2 },
    ],
    [{ model: motherboard, quantity: 1 }],
  ].map((memory) => ({ memory })),
)("rejeita uma seleção inválida em %j", ({ memory }) => {
  expect(() => checkMemorySlotCompatibility({ motherboard, memory })).toThrow();
});

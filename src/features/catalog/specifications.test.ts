import { expect, it } from "vitest";
import { ZodError } from "zod";
import { createDetailedCompositionCatalog } from "../../mocks/catalog";
import { productCatalogSchema } from "./products";
import { catalogSchema } from "./schemas";
import {
  headsetSpecsSchema,
  keyboardSpecsSchema,
  memoryComposition,
  monitorSpecsSchema,
  mouseSpecsSchema,
} from "./specifications";

const source = { kind: "manual", reference: "Manual B, p. 5" };

it.each([
  ["memory", 2, 2, 16],
  ["memory-kit", 1, 2, 16],
  ["memory-kit", 2, 4, 32],
] as const)(
  "calcula a ocupação de %s com quantidade %i",
  (id, quantity, slots, capacityGb) => {
    const model = createDetailedCompositionCatalog().models.find(
      (m) => m.id === id,
    );
    if (model?.role !== "memory") throw new Error("Memória ausente");
    model.name = "Memória sem descrição";
    expect(memoryComposition(model, quantity)).toEqual({ slots, capacityGb });
  },
);

it("preserva capacidade desconhecida e rejeita quantidades inválidas ou totais inseguros", () => {
  const model = parseModel(memory);
  if (model?.role !== "memory") throw new Error("Memória ausente");
  expect(memoryComposition(model, 2)).toEqual({
    slots: 2,
    capacityGb: undefined,
  });
  for (const quantity of [0, 1.5, Number.MAX_SAFE_INTEGER]) {
    expect(() =>
      memoryComposition({ ...model, unitsPerKit: 2 }, quantity),
    ).toThrow();
  }
});

it.each([
  { state: "present" },
  { state: "absent", source: { kind: "seller", reference: "Loja" } },
  { state: "absent", source: { ...source, reference: " " } },
  { state: "present", source },
])(
  "rejeita evidência inválida ou divergente das funções incluídas %j",
  (cooler) => {
    expect(() =>
      parseModel({
        id: "p",
        familyId: "f",
        role: "cpu",
        status: "published",
        name: "CPU",
        included: [],
        technical: { cooler },
      }),
    ).toThrow(ZodError);
  },
);

it("preserva o resumo e a evidência da refrigeração separada na torre detalhada", () => {
  const cpu = createDetailedCompositionCatalog().models.find(
    (m) => m.id === "cpu-b",
  );
  expect(cpu).toMatchObject({
    specifications: { summary: "12 threads" },
    technical: { cooler: { state: "absent", source: { kind: "manual" } } },
  });
});

function parseModel(model: unknown) {
  return catalogSchema.parse({
    models: [model],
    configurations: [],
    offers: [],
    stores: [],
  }).models[0];
}

const memory = {
  id: "ram",
  familyId: "ddr4",
  role: "memory",
  status: "published",
  name: "RAM",
};
const moduleCapacity = { value: 8, unit: "GB", source };

it.each([
  { ...memory, unitsPerKit: 2 },
  { ...memory, role: "storage", subcategory: "ssd", capacityGb: 1000 },
  { ...memory, role: "storage", subcategory: "hdd", capacityGb: 2000 },
])(
  "exige origem da quantidade física ou da capacidade comercial %j",
  (model) => {
    expect(() => parseModel(model)).toThrow(ZodError);
    const evidence =
      "unitsPerKit" in model
        ? { kitSource: source }
        : { capacitySource: source };
    expect(parseModel({ ...model, ...evidence })).toMatchObject(evidence);
  },
);

it.each(["unknown", "absent", "not-applicable"])(
  "preserva a taxa com capacidade em estado %s",
  (state) => {
    const technical = {
      moduleCapacity: { state, source },
      transferRate: { value: 3200, unit: "MT/s", source },
    };
    const model = parseModel({ ...memory, technical });
    if (model?.role !== "memory") throw new Error("Memória ausente");
    expect(model.technical).toMatchObject(technical);
    expect(memoryComposition(model, 2).capacityGb).toBeUndefined();
  },
);
it("aceita a taxa isolada quando a capacidade não consta da ficha", () => {
  const transferRate = { value: 3200, unit: "MT/s", source };
  expect(parseModel({ ...memory, technical: { transferRate } })).toMatchObject({
    technical: { transferRate },
  });
});

it.each([
  ["motherboard", "socket", "AM4"],
  ["case", "boardFormat", "ATX"],
  ["storage", "protocol", "NVMe"],
] as const)(
  "registra a origem do atributo textual de %s",
  (role, key, value) => {
    const model = createDetailedCompositionCatalog().models.find(
      (m) => m.role === role,
    );
    expect(model).toMatchObject({
      technical: { [key]: { value, source: { kind: "manufacturer" } } },
    });
    expect(() =>
      parseModel({
        ...model,
        technical: { [key]: { value: " ", source } },
      }),
    ).toThrow(ZodError);
  },
);

it.each([
  ["powerSupply", "power", 550, "W"],
  ["graphics", "videoMemory", 6, "GB"],
  ["cooling", "fanDiameter", 120, "mm"],
] as const)(
  "valida a medida de %s e rejeita unidade incompatível",
  (role, key, value, unit) => {
    const model = {
      ...memory,
      role,
      ...(role === "cooling" ? { subcategory: "air-cooler" } : {}),
    };
    const technical = { [key]: { value, unit, source } };
    expect(parseModel({ ...model, technical })).toMatchObject({ technical });
    expect(() =>
      parseModel({
        ...model,
        technical: { [key]: { value, unit: "V", source } },
      }),
    ).toThrow(ZodError);
  },
);

it("preserva medidas com unidade e fonte por categoria", () => {
  const transferRate = { value: 3200, unit: "MT/s", source };
  expect(
    parseModel({ ...memory, technical: { moduleCapacity, transferRate } }),
  ).toMatchObject({ technical: { moduleCapacity, transferRate } });
});

it.each([
  { moduleCapacity: { ...moduleCapacity, unit: "GiB" } },
  { moduleCapacity: { ...moduleCapacity, value: 0 } },
  { moduleCapacity: { ...moduleCapacity, source: undefined } },
  { moduleCapacity, transferRate: { value: 3200, unit: "MHz", source } },
  { moduleCapacity, cooler: { state: "present", source } },
])("rejeita dados de memória incompatíveis %j", (technical) => {
  expect(() => parseModel({ ...memory, technical })).toThrow(ZodError);
});

it.each(["present", "absent", "unknown", "not-applicable"])(
  "registra o estado %s da inclusão do cooler com a origem",
  (state) => {
    const cooler = { state, source };
    const model = parseModel({
      id: "p",
      familyId: "f",
      role: "cpu",
      status: "published",
      name: "CPU",
      included: state === "present" ? ["cooling"] : [],
      technical: { cooler },
    });
    expect(model).toMatchObject({ technical: { cooler } });
  },
);

it("mantém desconhecida a inclusão omitida no manual, mesmo com cooler no título", () => {
  const model = parseModel({
    id: "p",
    familyId: "f",
    role: "cpu",
    status: "draft",
    name: "CPU com cooler",
    technical: {},
  });
  expect(model).toMatchObject({
    included: [],
    technical: { cooler: { state: "unknown" } },
  });
});

it("aceita soquete comprovado na CPU sem deduzir a presença do cooler", () => {
  const cpu = {
    id: "p",
    familyId: "f",
    role: "cpu",
    status: "published",
    name: "CPU",
  };
  const socket = { value: "AM5", source };
  expect(parseModel({ ...cpu, technical: { socket } })).toMatchObject({
    technical: { socket, cooler: { state: "unknown" } },
  });
  expect(() =>
    parseModel({ ...cpu, technical: { socket: { value: "AM5" } } }),
  ).toThrow(ZodError);
});

it("registra a contagem de slots da placa-mãe com evidência", () => {
  const motherboard = {
    id: "board",
    familyId: "board-family",
    role: "motherboard",
    status: "published",
    name: "Placa-mãe",
  };
  const socket = { value: "AM4", source };
  const memorySlots = { value: 2, unit: "slots", source };
  const zeroSlots = { ...memorySlots, value: 0 };
  expect(
    parseModel({
      ...motherboard,
      technical: { socket: { state: "unknown" }, memorySlots: zeroSlots },
    }),
  ).toMatchObject({ technical: { memorySlots: zeroSlots } });
  expect(
    parseModel({ ...motherboard, technical: { socket, memorySlots } }),
  ).toMatchObject({ technical: { socket, memorySlots } });
  expect(parseModel({ ...motherboard, technical: { socket } })).toMatchObject({
    technical: { socket },
  });
  expect(
    parseModel({
      ...motherboard,
      technical: { socket, memorySlots: { state: "unknown", source } },
    }),
  ).toMatchObject({
    technical: { memorySlots: { state: "unknown", source } },
  });
  for (const invalid of [
    { value: 2, unit: "slots" },
    { ...memorySlots, value: -1 },
    { ...memorySlots, value: 2.5 },
    { ...memorySlots, unit: "GB" },
  ]) {
    expect(() =>
      parseModel({
        ...motherboard,
        technical: { socket, memorySlots: invalid },
      }),
    ).toThrow(ZodError);
  }
});

function parseOtherProduct(model: unknown) {
  return productCatalogSchema.parse({
    models: [model],
    configurations: [],
    offers: [],
    stores: [],
  }).models[0];
}

it.each(["headphones", "iem", "mousepad"])(
  "preserva a identidade de %s sem aceitar campos de headset",
  (category) => {
    const model = {
      id: "modelo-v2",
      familyId: "linha",
      status: "published",
      name: "Modelo",
      kind: "peripheral",
      category,
    };
    expect(parseOtherProduct(model)).toEqual(model);
    const technical = { microphone: { value: "Destacável", source } };
    expect(() => parseOtherProduct({ ...model, technical })).toThrow(ZodError);
  },
);

it("valida peso, conexão e taxa de consulta de mouse com fonte e unidades", () => {
  const technical = {
    weight: { value: 58, unit: "g", source },
    connection: { value: "Sem fio 2,4 GHz", source },
    pollingRate: { value: 4000, unit: "Hz", source },
  };
  const mouse = {
    id: "mouse-1",
    familyId: "mouse-f",
    status: "published",
    name: "Mouse Leve",
    kind: "peripheral",
    category: "mouse",
  };
  expect(() =>
    parseOtherProduct({
      ...mouse,
      technical: { ...technical, layout: { value: "ABNT2", source } },
    }),
  ).toThrow(ZodError);
  expect(mouseSpecsSchema.parse(technical)).toEqual(technical);
  expect(parseOtherProduct({ ...mouse, technical })).toMatchObject({
    technical,
  });
  expect(
    mouseSpecsSchema.parse({
      weight: { state: "unknown" },
      connection: { state: "unknown", source },
      pollingRate: { state: "absent", source },
    }),
  ).toEqual({
    weight: { state: "unknown" },
    connection: { state: "unknown", source },
    pollingRate: { state: "absent", source },
  });
  for (const invalid of [
    { weight: { value: 58, unit: "kg", source } },
    { weight: { value: 58, unit: "g" } },
    { weight: { value: 0, unit: "g", source } },
    { weight: { value: 58.5, unit: "g", source } },
    { connection: { value: " ", source } },
    { connection: { value: "USB" } },
    { pollingRate: { value: 4, unit: "kHz", source } },
    { pollingRate: { value: 1000, unit: "Hz" } },
    { pollingRate: { state: "absent" } },
    { resolution: { value: "4K", source } },
  ]) {
    expect(() => mouseSpecsSchema.parse(invalid)).toThrow(ZodError);
  }
});

it("valida atributos de headset diferenciando ausente de desconhecido", () => {
  const wireless = {
    connection: { value: "Sem fio 2,4 GHz", source },
    weight: { value: 265, unit: "g", source },
    microphone: { value: "Destacável", source },
    battery: { value: 40, unit: "h", source },
  };
  const wiredWithoutMic = {
    connection: { value: "Com fio P2 3,5 mm", source },
    weight: { value: 240, unit: "g", source },
    microphone: { state: "absent", source },
    battery: { state: "absent", source },
  };
  const unknown = {
    connection: { state: "unknown" },
    weight: { state: "unknown" },
    microphone: { state: "unknown" },
    battery: { state: "unknown" },
  };
  const headset = {
    id: "headset-1",
    familyId: "headset-f",
    status: "published",
    name: "Echo H7",
    kind: "peripheral",
    category: "headset",
  };
  expect(headsetSpecsSchema.parse(wireless)).toEqual(wireless);
  expect(headsetSpecsSchema.parse(wiredWithoutMic)).toEqual(wiredWithoutMic);
  expect(headsetSpecsSchema.parse(unknown)).toEqual(unknown);
  expect(parseOtherProduct({ ...headset, technical: wireless })).toMatchObject({
    technical: wireless,
  });
  expect(
    parseOtherProduct({ ...headset, technical: wiredWithoutMic }),
  ).toMatchObject({ technical: wiredWithoutMic });
  expect(parseOtherProduct({ ...headset, technical: unknown })).toMatchObject({
    technical: unknown,
  });
  for (const invalid of [
    { microphone: { state: "absent" } },
    { battery: { state: "absent" } },
    { battery: { value: 40, unit: "min", source } },
    { battery: { value: 0, unit: "h", source } },
    { battery: { value: 40.5, unit: "h", source } },
    { battery: { value: 40, unit: "h" } },
    { weight: { value: 265, unit: "kg", source } },
    { connection: { value: " ", source } },
    { pollingRate: { value: 1000, unit: "Hz", source } },
  ]) {
    expect(() => headsetSpecsSchema.parse(invalid)).toThrow(ZodError);
  }
});

it("valida diagonal e sincronização de monitor reutilizando resolução, painel e frequência", () => {
  const technical = {
    diagonal: { value: 24.5, unit: "polegadas", source },
    resolution: { value: "1920x1080", source },
    panel: { value: "IPS", source },
    refreshRate: { value: 240, unit: "Hz", source },
    sync: { value: "FreeSync Premium", source },
  };
  const monitor = {
    id: "monitor-1",
    familyId: "monitor-f",
    status: "published",
    name: "Horizon 24F",
    kind: "peripheral",
    category: "monitor",
  };
  expect(monitorSpecsSchema.parse(technical)).toEqual(technical);
  expect(parseOtherProduct({ ...monitor, technical })).toMatchObject({
    technical,
  });
  expect(
    monitorSpecsSchema.parse({
      diagonal: { state: "unknown" },
      resolution: { state: "unknown" },
      panel: { state: "unknown" },
      refreshRate: { state: "unknown" },
      sync: { state: "absent", source },
    }),
  ).toEqual({
    diagonal: { state: "unknown" },
    resolution: { state: "unknown" },
    panel: { state: "unknown" },
    refreshRate: { state: "unknown" },
    sync: { state: "absent", source },
  });
  for (const invalid of [
    { diagonal: { value: 27, unit: "cm", source } },
    { diagonal: { value: 0, unit: "polegadas", source } },
    { diagonal: { value: -24, unit: "polegadas", source } },
    { diagonal: { value: 27, unit: "polegadas" } },
    { refreshRate: { value: 180, unit: "MHz", source } },
    { refreshRate: { value: 144.5, unit: "Hz", source } },
    { refreshRate: { value: 0, unit: "Hz", source } },
    { sync: { value: " ", source } },
    { sync: { state: "absent" } },
    { weight: { value: 58, unit: "g", source } },
  ]) {
    expect(() => monitorSpecsSchema.parse(invalid)).toThrow(ZodError);
  }
});

it("valida tamanho, conexão e Rapid Trigger de teclado preservando layout e switch", () => {
  const technical = {
    layout: { value: "ABNT2", source },
    switchType: { value: "Magnético", source },
    size: { value: "75%", source },
    connection: { value: "Com fio USB-C", source },
    rapidTrigger: { state: "present", source },
  };
  const keyboard = {
    id: "keyboard-1",
    familyId: "keyboard-f",
    status: "published",
    name: "Axis K75",
    kind: "peripheral",
    category: "keyboard",
  };
  expect(keyboardSpecsSchema.parse(technical)).toEqual(technical);
  expect(parseOtherProduct({ ...keyboard, technical })).toMatchObject({
    technical,
  });
  for (const state of ["present", "absent", "not-applicable", "unknown"]) {
    const rapidTrigger = state === "unknown" ? { state } : { state, source };
    expect(keyboardSpecsSchema.parse({ rapidTrigger })).toEqual({
      rapidTrigger,
    });
  }
  for (const invalid of [
    { rapidTrigger: { state: "present" } },
    { rapidTrigger: { state: "absent" } },
    { rapidTrigger: { value: "Sim", source } },
    { size: { value: " ", source } },
    { size: { value: "75%" } },
    { connection: { value: "USB" } },
    { diagonal: { value: 27, unit: "polegadas", source } },
  ]) {
    expect(() => keyboardSpecsSchema.parse(invalid)).toThrow(ZodError);
  }
});

import { expect, it } from "vitest";
import { productDisplaySchema } from "@/features/catalog/products";
import { productCategory, specificationRows } from "./specification-rows";

it.each([
  ["peripheral", "mouse", "Mouse"],
  ["peripheral", "keyboard", "Teclado"],
  ["peripheral", "monitor", "Monitor"],
  ["peripheral", "headset", "Headset"],
  ["peripheral", "mousepad", "Mousepad"],
  ["peripheral", "headphones", "Fone de ouvido"],
  ["peripheral", "iem", "Fone intra-auricular (IEM)"],
  ["accessory", "suporte", "Suporte"],
  ["accessory", "thermal-paste", "Pasta térmica"],
  ["accessory", "cable", "Cabo"],
  ["accessory", "adapter", "Adaptador"],
  ["accessory", "extension", "Extensão"],
  ["accessory", "hub", "Hub"],
  ["accessory", "lighting", "Iluminação"],
  ["accessory", "organizer", "Organizador"],
])(
  "identifica %s de categoria %s no cartão e na ficha",
  (kind, category, label) => {
    const model = productDisplaySchema.parse({
      id: "modelo",
      familyId: "familia",
      name: "Modelo",
      status: "published",
      kind,
      category,
    });
    expect(productCategory(model)).toBe(label);
    expect(specificationRows(model)).toContainEqual({
      label: "Categoria",
      value: label,
    });
  },
);

it.each([
  ["desktop", "monitor"],
  ["accessory", "computador"],
  ["peripheral", "suporte"],
  ["accessory", "iem"],
  ["peripheral", "cable"],
  ["peripheral", "desconhecida"],
])("recusa %s com categoria %s antes de exibir a ficha", (kind, category) => {
  expect(
    productDisplaySchema.safeParse({
      id: "modelo",
      familyId: "familia",
      name: "Modelo",
      status: "published",
      kind,
      category,
    }).success,
  ).toBe(false);
});

it("exibe peso, conexão e taxa de consulta de mouse com fontes e estado desconhecido", () => {
  const source = { kind: "manufacturer" as const, reference: "Ficha Vector" };
  const model = productDisplaySchema.parse({
    id: "vector-m2",
    familyId: "vector-m",
    name: "Vector M2",
    status: "published",
    kind: "peripheral",
    category: "mouse",
    technical: {
      weight: { value: 58, unit: "g", source },
      connection: { value: "Sem fio 2,4 GHz", source },
      pollingRate: { value: 4000, unit: "Hz", source },
      sensor: { value: "Óptico", source },
      shape: { value: "Simétrico", source },
      length: { value: 120, unit: "mm", source },
      width: { value: 62, unit: "mm", source },
      height: { value: 38, unit: "mm", source },
      battery: { value: 50, unit: "h", source },
    },
  });
  expect(specificationRows(model)).toEqual(
    expect.arrayContaining([
      { label: "Peso", value: "58 g", sources: [source] },
      { label: "Conexão", value: "Sem fio 2,4 GHz", sources: [source] },
      { label: "Taxa de consulta", value: "4000 Hz", sources: [source] },
      { label: "Sensor", value: "Óptico", sources: [source] },
      { label: "Formato", value: "Simétrico", sources: [source] },
      { label: "Comprimento", value: "120 mm", sources: [source] },
      { label: "Largura", value: "62 mm", sources: [source] },
      { label: "Altura", value: "38 mm", sources: [source] },
      { label: "Bateria", value: "50 h", sources: [source] },
    ]),
  );
  const unknown = productDisplaySchema.parse({
    ...model,
    id: "vector-sem-ficha",
    technical: { weight: { state: "unknown" } },
  });
  expect(specificationRows(unknown)).toEqual(
    expect.arrayContaining([
      { label: "Peso", value: "Não informado", sources: [undefined] },
      { label: "Conexão", value: undefined, sources: [undefined] },
      { label: "Taxa de consulta", value: undefined, sources: [undefined] },
    ]),
  );
});

it("diferencia microfone e bateria ausentes de desconhecidos na ficha de headset", () => {
  const source = { kind: "manual" as const, reference: "Manual Echo H7" };
  const base = {
    id: "echo-h7",
    familyId: "echo-h",
    name: "Echo H7",
    status: "published" as const,
    kind: "peripheral" as const,
    category: "headset" as const,
  };
  const wireless = productDisplaySchema.parse({
    ...base,
    technical: {
      connection: { value: "Sem fio 2,4 GHz", source },
      weight: { value: 265, unit: "g", source },
      microphone: { value: "Destacável", source },
      drivers: { value: "Dinâmicos", source },
      battery: { value: 40, unit: "h", source },
    },
  });
  expect(specificationRows(wireless)).toEqual(
    expect.arrayContaining([
      { label: "Conexão", value: "Sem fio 2,4 GHz", sources: [source] },
      { label: "Peso", value: "265 g", sources: [source] },
      { label: "Microfone", value: "Destacável", sources: [source] },
      { label: "Transdutores", value: "Dinâmicos", sources: [source] },
      { label: "Bateria", value: "40 h", sources: [source] },
    ]),
  );
  const absent = productDisplaySchema.parse({
    ...base,
    id: "echo-h7-wired",
    technical: {
      connection: { value: "Com fio P2 3,5 mm", source },
      weight: { value: 240, unit: "g", source },
      microphone: { state: "absent", source },
      battery: { state: "absent", source },
    },
  });
  expect(specificationRows(absent)).toEqual(
    expect.arrayContaining([
      { label: "Microfone", value: "Ausente", sources: [source] },
      { label: "Bateria", value: "Ausente", sources: [source] },
    ]),
  );
  const unknown = productDisplaySchema.parse({
    ...base,
    id: "echo-sem-ficha",
    technical: {
      microphone: { state: "unknown" },
      battery: { state: "unknown" },
    },
  });
  expect(specificationRows(unknown)).toEqual(
    expect.arrayContaining([
      { label: "Microfone", value: "Não informado", sources: [undefined] },
      { label: "Bateria", value: "Não informado", sources: [undefined] },
    ]),
  );
});

it("exibe diagonal e sincronização de monitor junto de resolução, painel e frequência", () => {
  const source = { kind: "manufacturer" as const, reference: "Ficha Horizon" };
  const model = productDisplaySchema.parse({
    id: "horizon-27q",
    familyId: "horizon",
    name: "Horizon 27Q",
    status: "published",
    kind: "peripheral",
    category: "monitor",
    technical: {
      diagonal: { value: 27, unit: "polegadas", source },
      resolution: { value: "2560x1440", source },
      panel: { value: "IPS", source },
      refreshRate: { value: 180, unit: "Hz", source },
      sync: { value: "FreeSync Premium", source },
      ports: { value: "HDMI", source },
      adjustments: { value: "Inclinação", source },
    },
  });
  expect(specificationRows(model)).toEqual(
    expect.arrayContaining([
      { label: "Diagonal", value: "27 polegadas", sources: [source] },
      { label: "Resolução", value: "2560x1440", sources: [source] },
      { label: "Painel", value: "IPS", sources: [source] },
      { label: "Taxa de atualização", value: "180 Hz", sources: [source] },
      { label: "Sincronização", value: "FreeSync Premium", sources: [source] },
      { label: "Conexões", value: "HDMI", sources: [source] },
      { label: "Ajustes", value: "Inclinação", sources: [source] },
    ]),
  );
});

it("exibe tamanho, conexão e Rapid Trigger de teclado preservando layout e switch", () => {
  const source = { kind: "manufacturer" as const, reference: "Ficha Axis" };
  const base = {
    id: "axis-k75",
    familyId: "axis-k",
    name: "Axis K75",
    status: "published" as const,
    kind: "peripheral" as const,
    category: "keyboard" as const,
  };
  const magnetic = productDisplaySchema.parse({
    ...base,
    technical: {
      layout: { value: "ABNT2", source },
      switchType: { value: "Magnético", source },
      size: { value: "75%", source },
      connection: { value: "Com fio USB-C", source },
      rapidTrigger: { state: "present", source },
      technology: { value: "Efeito Hall", source },
      pollingRate: { value: 1000, unit: "Hz", source },
    },
  });
  expect(specificationRows(magnetic)).toEqual(
    expect.arrayContaining([
      { label: "Layout", value: "ABNT2", sources: [source] },
      { label: "Switch", value: "Magnético", sources: [source] },
      { label: "Tamanho", value: "75%", sources: [source] },
      { label: "Conexão", value: "Com fio USB-C", sources: [source] },
      { label: "Rapid Trigger", value: "Presente", sources: [source] },
      { label: "Tecnologia", value: "Efeito Hall", sources: [source] },
      { label: "Taxa de consulta", value: "1000 Hz", sources: [source] },
    ]),
  );
  const tactile = productDisplaySchema.parse({
    ...base,
    id: "axis-k75-tactile",
    technical: {
      rapidTrigger: { state: "absent", source },
    },
  });
  expect(specificationRows(tactile)).toEqual(
    expect.arrayContaining([
      { label: "Rapid Trigger", value: "Ausente", sources: [source] },
    ]),
  );
});

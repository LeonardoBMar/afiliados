import { expect, it } from "vitest";
import { productDisplaySchema } from "@/features/catalog/products";
import { productCategory, specificationRows } from "./specification-rows";

it.each([
  ["mouse", "Mouse"],
  ["keyboard", "Teclado"],
  ["monitor", "Monitor"],
  ["headset", "Headset"],
  ["mousepad", "Mousepad"],
])("identifica %s no cartão e na ficha do produto", (category, label) => {
  const model = productDisplaySchema.parse({
    id: "modelo",
    familyId: "familia",
    name: "Modelo",
    status: "published",
    kind: "peripheral",
    category,
  });
  expect(productCategory(model)).toBe(label);
  expect(specificationRows(model)).toContainEqual({
    label: "Categoria",
    value: label,
  });
});

it.each([
  ["desktop", "monitor"],
  ["accessory", "computador"],
  ["peripheral", "suporte"],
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
    },
  });
  expect(specificationRows(model)).toEqual(
    expect.arrayContaining([
      { label: "Peso", value: "58 g", sources: [source] },
      { label: "Conexão", value: "Sem fio 2,4 GHz", sources: [source] },
      { label: "Taxa de consulta", value: "4000 Hz", sources: [source] },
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

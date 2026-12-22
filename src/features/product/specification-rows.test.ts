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

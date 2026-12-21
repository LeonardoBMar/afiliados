import { expect, it } from "vitest";
import { buildPosition } from "./position";
it("distingue os tipos de refrigeração e rejeita posições incompletas", () => {
  expect(buildPosition("component", "cooling", "fan")).toEqual({
    role: "cooling",
    subcategory: "fan",
  });
  expect(buildPosition("component", "cooling", "air-cooler")).toEqual({
    role: "cooling",
    subcategory: "air-cooler",
  });
  expect(buildPosition("component", "cooling")).toBeUndefined();
  expect(buildPosition("component", "cooling", "outro")).toBeUndefined();
  expect(buildPosition("component", "outro")).toBeUndefined();
});
it("usa o papel do componente e mantém os extras fora das posições da torre", () => {
  expect(buildPosition("component", "cpu")).toEqual({ role: "cpu" });
  expect(buildPosition("peripheral", "mouse")).toEqual({ kind: "peripheral" });
  expect(buildPosition("accessory")).toEqual({ kind: "accessory" });
});

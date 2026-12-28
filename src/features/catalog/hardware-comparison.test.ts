import { expect, it } from "vitest";
import { classifyHardware } from "./hardware-comparison";
const source = { kind: "manual", reference: "Ficha técnica" } as const;
const disk = {
  role: "storage",
  id: "a",
  subcategory: "ssd",
  capacityGb: 1000,
  capacitySource: source,
} as const;
const item = { role: "storage", modelId: "a", quantity: 1 } as const;
it("separa identidade, capacidade documentada e objetivo comum", () => {
  const alt = { ...disk, id: "b" };
  const models = [disk, alt];
  expect(classifyHardware([item], models, [item])).toBe("exact");
  expect(classifyHardware([item], models, [{ ...item, quantity: 2 }])).toBe(
    "goal",
  );
  const replacement = { ...item, modelId: "b" };
  expect(classifyHardware([item], models, [replacement])).toBe("similar");
  expect(
    classifyHardware(
      [item],
      [disk, { ...alt, capacitySource: undefined }],
      [replacement],
    ),
  ).toBe("goal");
});

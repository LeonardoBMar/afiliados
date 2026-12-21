import { expect, it } from "vitest";
import { addModel } from "./comparison";
import type { ResultItem } from "./result-schemas";
const gpu: ResultItem = {
  kind: "component",
  category: "graphics",
  name: "Placa",
  id: "gpu-1",
};
it("aceita quatro modelos da mesma família e recusa repetição, categoria diferente e excesso", () => {
  let items: ResultItem[] = [];
  for (const id of ["a", "b", "c", "d"]) {
    const item = { ...gpu, id, familyId: "serie" };
    const next = addModel(items, item);
    expect(next).toEqual([...items, item]);
    if (typeof next === "string") throw new Error(next);
    items = next;
  }
  expect(addModel(items, { ...gpu, id: "b" })).toMatch(/já/);
  expect(addModel(items.slice(0, 1), { ...gpu, category: "cpu" })).toMatch(
    /categoria/,
  );
  expect(addModel(items, gpu)).toMatch(/quatro/);
  expect(items).toHaveLength(4);
});

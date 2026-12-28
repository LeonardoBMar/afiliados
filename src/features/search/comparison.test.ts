import { expect, it } from "vitest";
import { reduceComparison } from "./comparison";
import type { ResultItem } from "./result-schemas";
const gpu: ResultItem = {
  kind: "component",
  category: "graphics",
  name: "Placa",
  id: "gpu-1",
};
it("aceita quatro modelos da mesma família e recusa repetição, categoria diferente e excesso", () => {
  let items: ResultItem[] = [];
  function add(item: ResultItem, current = items) {
    return reduceComparison(
      { status: "ready", items: current, notice: "" },
      { type: "add", item },
    );
  }
  for (const id of ["a", "b", "c", "d"]) {
    const item = { ...gpu, id, familyId: "serie" };
    const next = add(item);
    expect(next.status).toBe("ready");
    expect(next.items).toEqual([...items, item]);
    items = next.items;
  }
  expect(add({ ...gpu, id: "b" }).notice).toMatch(/já/);
  expect(add({ ...gpu, category: "cpu" }, items.slice(0, 1)).notice).toMatch(
    /categoria/,
  );
  expect(add(gpu).notice).toMatch(/quatro/);
  expect(items).toHaveLength(4);
});

it("recusa PCs sem revisão elegível e restaura só os ainda comparáveis", () => {
  const item: ResultItem = {
    kind: "desktop",
    id: "incompleto",
    name: "PC incompleto",
    category: "computador",
  };
  const initial = { items: [], notice: "", status: "ready" as const };
  expect(reduceComparison(initial, { type: "add", item })).toMatchObject({
    items: [],
    status: "rejected",
  });
  expect(
    reduceComparison(initial, {
      type: "restore",
      ids: [item.id],
      available: [item],
    }).items,
  ).toEqual([]);
});

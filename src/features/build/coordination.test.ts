import { expect, it, vi } from "vitest";
import { openBuildStore } from "./local-store";
import type { Build, BuildItem } from "./schemas";
const clock = () => new Date("2026-12-18T12:00:00Z");
const disk: BuildItem = {
  kind: "component",
  modelId: "ssd",
  quantity: 1,
  mode: "buy",
};
const memory = { ...disk, modelId: "memory" };
const add = (item: BuildItem) => ({ type: "add", item }) as const;
const options = {
  clock,
  modelFor: (id: string) => ({
    role: id === "memory" ? ("memory" as const) : ("storage" as const),
  }),
  assess: (_before: Build, after: Build) => ({
    compatibility: "unknown" as const,
    totalCents: after.items.length * 100,
  }),
};
function storage() {
  let raw: string | null = null;
  return {
    getItem: () => raw,
    setItem: vi.fn((_key: string, value: string) => {
      raw = value;
    }),
  };
}
function tab(shared: ReturnType<typeof storage>) {
  const store = openBuildStore(
    async () => ({ status: "unavailable" }),
    () => shared,
  );
  return { ...store, edit: store.editor(options) };
}

it("reaplica adições independentes à última revisão mesmo antes da notificação", async () => {
  const shared = storage();
  const a = tab(shared),
    b = tab(shared);
  await a.edit(add(memory));
  await b.edit(add(disk));
  expect(tab(shared).getSnapshot().build).toMatchObject({
    editRevision: 2,
    items: [memory, disk],
  });
});

const quantity = (quantity: number) =>
  ({ type: "quantity", modelId: "ssd", quantity }) as const;
it("reapresenta a quantidade atual e permite cancelar ou retomar", async () => {
  const shared = storage(),
    a = tab(shared);
  await a.edit(add(disk));
  const b = tab(shared);
  await a.edit(quantity(2));
  const conflict = await b.edit(quantity(3));
  expect(conflict).toMatchObject({
    status: "confirmation",
    previous: { quantity: 2 },
    proposed: { quantity: 3 },
  });
  if (conflict.status !== "confirmation") throw Error();
  expect((await conflict.decide("cancel")).build.items[0]?.quantity).toBe(2);
  expect(tab(shared).getSnapshot().build.editRevision).toBe(2);
});

it("reavalia a troca, renova a contagem da limpeza e impede desfazer antigo", async () => {
  const shared = storage(),
    a = tab(shared);
  const added = await a.edit(add(disk));
  const b = tab(shared);
  const clear = await a.edit({ type: "clear" });
  const swap = await a.edit({
    type: "replace",
    modelId: "ssd",
    item: { ...disk, modelId: "novo" },
  });
  if (
    added.status !== "applied" ||
    clear.status !== "confirmation" ||
    swap.status !== "confirmation"
  )
    throw Error();
  await b.edit(add(memory));
  expect(await added.undo()).toMatchObject({ status: "stale" });
  expect(await clear.decide("confirm")).toMatchObject({
    status: "confirmation",
    count: 2,
  });
  const renewed = await swap.decide("confirm");
  expect(renewed).toMatchObject({
    status: "confirmation",
    impact: { totalCents: 200 },
  });
  if (renewed.status !== "confirmation") throw Error();
  const changed = await renewed.decide("confirm");
  if (changed.status !== "applied") throw Error();
  expect(tab(shared).getSnapshot().build.items[0]?.modelId).toBe("novo");
  await changed.undo();
  expect(tab(shared).getSnapshot().build).toMatchObject({
    items: [disk, memory],
    editRevision: 4,
  });
});

it("sem trava detecta corrida antes da escrita e retém a intenção", async () => {
  const shared = storage();
  const a = tab(shared);
  const b = tab(shared);
  await a.edit(add(disk));
  const staged = storage();
  await tab(staged).edit(add(memory));
  const previous = shared.getItem;
  let calls = 0;
  shared.getItem = () => (++calls === 1 ? previous() : staged.getItem());
  const result = await b.edit(add(memory));
  expect(result.status).toBe("conflict");
  expect(b.getSnapshot()).toMatchObject({
    pending: add(memory),
    build: { items: [memory] },
  });
  expect(shared.setItem).toHaveBeenCalledTimes(1);
});

it("relê dentro da trava e libera antes de aguardar preços", async () => {
  const shared = storage(),
    a = tab(shared);
  const b = tab(shared);
  const lock = vi.fn(async (_key: string, action: () => unknown) => {
    expect(shared.setItem).not.toHaveBeenCalled();
    return action();
  });
  vi.stubGlobal("navigator", { locks: { request: lock } });
  try {
    await b.edit(add(memory));
    expect(lock).toHaveBeenCalledOnce();
    expect(a.getSnapshot().build.items).toEqual([]);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("detecta colisão tardia de revisões iguais e permite rever sem substituir", async () => {
  const shared = storage();
  const a = tab(shared),
    b = tab(storage());
  await a.edit(add(disk));
  await b.edit(add(memory));
  shared.setItem("", JSON.stringify(b.getSnapshot().build));
  await a.refresh();
  expect(a.getSnapshot()).toMatchObject({
    pending: add(disk),
    build: { items: [memory] },
  });
  const resumed = await a.resume(options);
  expect(resumed).toMatchObject({ status: "confirmation", proposed: disk });
  if (resumed?.status !== "confirmation") throw Error();
  await resumed.decide("cancel");
  expect(a.getSnapshot().pending).toBeUndefined();
  expect(tab(shared).getSnapshot().build.items).toEqual([memory]);
});

it("não aceita uma cópia antiga mesmo depois da notificação", async () => {
  const shared = storage(),
    a = tab(shared),
    b = tab(shared);
  await a.edit(add(disk));
  const stale = { ...a.getSnapshot().build, items: [], editRevision: 2 };
  await b.edit(add(memory));
  await a.refresh();
  expect(await a.save(stale)).toMatchObject({ status: "stale" });
  expect(tab(shared).getSnapshot().build.items).toEqual([disk, memory]);
});

it("quando a trava é recusada, detecta uma gravação concorrente após escrever", async () => {
  const shared = storage(),
    other = storage();
  await tab(other).edit(add(memory));
  const a = tab(shared);
  const write = shared.setItem;
  shared.setItem = vi.fn((key: string, _value: string) =>
    write(key, other.getItem() ?? ""),
  );
  vi.stubGlobal("navigator", {
    locks: {
      request: async () => {
        throw Error("indisponível");
      },
    },
  });
  try {
    expect((await a.edit(add(disk))).status).toBe("conflict");
    const review = await a.resume(options);
    if (review?.status !== "confirmation") throw Error();
    shared.setItem = write;
    await review.decide("confirm");
    expect(tab(shared).getSnapshot().build).toMatchObject({
      editRevision: 2,
      items: [memory, disk],
    });
  } finally {
    vi.unstubAllGlobals();
  }
});

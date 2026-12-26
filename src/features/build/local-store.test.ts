import { expect, it, vi } from "vitest";
import { diskCatalog, savedDiskBuild } from "../../mocks/build";
import { catalogClock } from "../../mocks/catalog-clock";
import { openBuildStore } from "./local-store";
import { createBuildEditor } from "./operations";
import { readBuildPrices } from "./pricing";
import type { Build } from "./schemas";

const saved = savedDiskBuild();
const {
  items: [item],
  updatedAt,
} = saved;
function storage(raw: string | null = null) {
  return {
    getItem: () => raw,
    setItem: vi.fn((_key: string, value: string) => {
      raw = value;
    }),
  };
}
const offline = async () => ({ status: "unavailable" }) as const;

it("a limpeza dos dados em outra aba não recria uma edição pendente", async () => {
  let raw: string | null = null;
  const store = openBuildStore(offline, () => ({
    getItem: () => raw,
    setItem: (_, value) => {
      raw = value;
    },
  }));
  const edit = store.editor({
    clock: () => new Date(updatedAt),
    modelFor: () => ({ role: "storage" }),
  });
  await edit({ type: "add", item });
  expect(raw).not.toBeNull();
  raw = null;
  await store.refresh(null);
  expect(store.getSnapshot().pending).toBeUndefined();
  expect(store.getSnapshot().build.items).toEqual([]);
  store.close();
});

it("reabre a edição do MB03 e notifica a interface sem persistir o catálogo", async () => {
  const disk = storage();
  const store = openBuildStore(offline, () => disk);
  const edit = createBuildEditor({
    clock: () => new Date(updatedAt),
    modelFor: () => ({ role: "storage" }),
  });
  const observe = vi.fn();
  const unsubscribe = store.subscribe(observe);
  const result = edit(store.getSnapshot().build, { type: "add", item });
  await store.save(result.build);
  expect(observe).toHaveBeenCalled();
  unsubscribe();
  expect(JSON.parse(disk.getItem() ?? "null")).toEqual(saved);
  const restored = openBuildStore(offline, () => disk);
  expect(restored.getSnapshot().build).toEqual(saved);
  expect(disk.setItem).toHaveBeenCalledTimes(1);
});

it("reconsulta ao abrir e recupera a oferta sem gravar nem perder escolhas", async () => {
  const disk = storage(JSON.stringify(saved));
  const read = vi
    .fn(async (input: Build) =>
      readBuildPrices(
        {
          clock: catalogClock,
          load: async () => diskCatalog(56000),
        },
        input,
      ),
    )
    .mockRejectedValueOnce(Error("falha"));
  const store = openBuildStore(read, () => disk);
  await store.ready;
  expect(store.getSnapshot()).toMatchObject({
    build: saved,
    prices: { status: "unavailable" },
  });
  await store.refresh();
  expect(store.getSnapshot().prices).toMatchObject({
    pc: { knownCents: 56000 },
  });
  expect(disk.setItem).not.toHaveBeenCalled();
});

it.each(["acesso", "leitura", "espaço"])(
  "continua em memória após falha de %s e preserva o original",
  async (failure) => {
    const fail = () => {
      throw new DOMException("bloqueado");
    };
    const original = JSON.stringify(saved);
    const disk = storage(original);
    const store = openBuildStore(offline, () => {
      if (failure === "acesso") return fail();
      return {
        getItem: failure === "leitura" ? fail : disk.getItem,
        setItem: failure === "espaço" ? fail : disk.setItem,
      };
    });
    const next = { ...saved, editRevision: 2, items: [] };
    await store.save(next);
    expect(store.getSnapshot()).toMatchObject({
      build: next,
      warning:
        "Sua build ficará disponível apenas enquanto esta página estiver aberta",
    });
    expect(disk.getItem()).toBe(original);
  },
);

it("migra a amostra anterior em memória e só grava o formato atual na edição", async () => {
  const original = JSON.stringify({
    formatVersion: 0,
    items: [item],
    updatedAt,
  });
  const disk = storage(original);
  const store = openBuildStore(offline, () => disk);
  expect(store.getSnapshot().build).toEqual({ ...saved, editRevision: 0 });
  expect(disk.getItem()).toBe(original);
  await store.save(saved);
  expect(JSON.parse(disk.getItem() ?? "null")).toEqual(saved);
});

it.each([
  ["{", "inválido", []],
  [JSON.stringify({ ...saved, formatVersion: 2 }), "versão", []],
  [
    JSON.stringify({
      ...saved,
      items: [item, { ...item, quantity: 0 }],
      budgetCents: 420000,
      profile: "?",
    }),
    "parcial",
    [item],
  ],
  [JSON.stringify({ ...saved, items: [item, item] }), "parcial", [item]],
] as const)(
  "protege o original %s até depois de outra edição",
  async (raw, reason, items) => {
    const disk = storage(raw);
    const store = openBuildStore(offline, () => disk);
    expect(store.getSnapshot().build.items).toEqual(items);
    expect(store.getSnapshot().recovery).toContain(reason);
    if (raw.includes("420000"))
      expect(store.getSnapshot().build.budgetCents).toBe(420000);
    await store.save({ ...saved, editRevision: 2 });
    expect(disk.getItem()).toBe(raw);
    expect(store.getSnapshot().warning).toBeTruthy();
  },
);

it("recusa preços, contatos e destinos disfarçados de referência", () => {
  const disk = storage();
  const store = openBuildStore(offline, () => disk);
  for (const value of [
    { ...saved, price: 10 },
    { ...saved, items: [{ ...item, offerId: "https://loja.example/ref" }] },
    { ...saved, origin: { id: "a@b.example", revision: 1 } },
    { ...saved, items: [{ ...item, modelId: "https://loja.example" }] },
  ]) {
    expect(() => store.save(value)).toThrow();
  }
  expect(disk.setItem).not.toHaveBeenCalled();
});

it("ignora a consulta antiga depois de limpar e preserva arquivados na retomada", async () => {
  const disk = storage(JSON.stringify(saved));
  const catalog = {
    clock: catalogClock,
    load: async () => ({
      stores: [],
      offers: [],
      models: [
        {
          id: "ssd",
          name: "SSD",
          role: "storage",
          kind: "component",
          status: "archived",
        },
      ],
    }),
  };
  const store = openBuildStore(
    (input) => readBuildPrices(catalog, input),
    () => disk,
  );
  await store.ready;
  expect(store.getSnapshot()).toMatchObject({
    build: saved,
    prices: { items: [{ status: "archived" }] },
  });
  const pending = store.refresh();
  await store.save({ ...saved, editRevision: 2, items: [] });
  await pending;
  expect(store.getSnapshot().prices.status).toBe("empty");
});

it("recupera o modelo sem substituir uma escolha corrompida pelo menor preço", async () => {
  const original = JSON.stringify({
    ...saved,
    items: [{ ...item, offerId: 42 }],
  });
  const disk = storage(original);
  const store = openBuildStore(
    readBuildPrices.bind(null, {
      clock: catalogClock,
      load: async () => diskCatalog(56000),
    }),
    () => disk,
  );
  await store.ready;
  expect(store.getSnapshot()).toMatchObject({
    build: { items: [{ modelId: "ssd", quantity: 1 }] },
    prices: {
      items: [{ status: "selection-unavailable" }],
      pc: { knownCents: 0, pending: 1 },
    },
  });
  expect(disk.getItem()).toBe(original);
});

it("permite cancelar uma troca enquanto a leitura de preços continua", async () => {
  const installed = {
    ...saved,
    items: [{ ...item, modelId: "gpu-4060", offerId: "oferta-gpu-4060" }],
  };
  const disk = storage(JSON.stringify(installed));
  const read = vi.fn(offline);
  const store = openBuildStore(read, () => disk);
  await store.ready;
  const edit = store.editor({
    clock: () => new Date(updatedAt),
    modelFor: () => ({ role: "graphics" }),
  });
  const request = await edit({
    type: "add",
    item: { ...item, modelId: "gpu-4060-ti", offerId: "gpu-4060-ti-b" },
  });
  if (request.status !== "confirmation")
    throw new Error("A troca deveria exigir confirmação");
  const gate = Promise.withResolvers<Awaited<ReturnType<typeof offline>>>();
  read.mockReturnValue(gate.promise);
  const refreshing = store.refresh();
  try {
    expect((await request.decide("cancel")).status).toBe("cancelled");
    expect(store.getSnapshot()).toMatchObject({
      build: installed,
      prices: { status: "loading" },
    });
    expect(disk.setItem).not.toHaveBeenCalled();
  } finally {
    gate.resolve(await offline());
    await refreshing;
    store.close();
  }
});
it("exige nova consulta da recomendação se a montagem mudou em outra aba", async () => {
  const origin = { id: "torre-a", revision: 2 };
  const current = { ...saved, origin, budgetCents: 50000 };
  const disk = storage(JSON.stringify(current));
  const store = openBuildStore(offline, () => disk);
  const edit = store.editor({
    clock: () => new Date(updatedAt),
    modelFor: () => ({ role: "storage" }),
  });
  const command = {
    type: "restore" as const,
    origin,
    items: [{ ...item, quantity: 2 }],
  };
  const result = await edit(command, current);
  if (result.status !== "confirmation") throw Error(result.status);
  disk.setItem(
    "build",
    JSON.stringify({ ...current, editRevision: 2, budgetCents: 70000 }),
  );
  expect((await result.decide("confirm")).status).toBe("conflict");
  expect((await edit(command, current)).status).toBe("conflict");
  const budget = await edit({ type: "budget", budgetCents: 60000 }, current);
  expect(budget).toMatchObject({
    status: "confirmation",
    operation: "budget",
    build: { budgetCents: 70000 },
  });
  expect(disk.setItem).toHaveBeenCalledTimes(1);
  store.close();
});

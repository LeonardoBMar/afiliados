import { expect, it, vi } from "vitest";
import { catalogClock, createCatalog } from "@/mocks/catalog";
import { readBuildPrices } from "./pricing";
import { openBuildStore } from "./local-store";
import {
  importRecommendation,
  readRecommendationImport,
} from "./recommendation-import";
import type { Build } from "./schemas";

const profile = {
  game: "cs2",
  resolution: "1080p",
  priority: "fluidez",
} as const;
const origin = { id: "torre-a", revision: 1 };
const context = { clock: catalogClock, modelFor: () => undefined };
function setup(saved?: Build, second = false) {
  const catalog = createCatalog(second ? "two" : "single");
  const tower = catalog.configurations[second ? 1 : 0];
  if (!tower) throw Error("Torre ausente");
  const reference = {
    origin: { id: tower.id, revision: tower.revision },
    profile,
    budgetCents: 500000,
    confirmedTotalCents: second ? 462000 : 442000,
    items: tower.items.map((part) => {
      const model = catalog.models.find((m) => m.id === part.modelId);
      return {
        ...part,
        role: model?.role,
        included: model?.included,
        unitsPerKit: model?.unitsPerKit,
        offerId: "oferta-" + part.modelId,
      };
    }),
  };
  const source = { clock: catalogClock, load: vi.fn(async () => catalog) };
  const prices = {
    clock: catalogClock,
    load: async () => ({
      ...catalog,
      configurations: [],
      offers: catalog.offers.filter((o) =>
        tower.items.some((i) => i.modelId === o.modelId),
      ),
      models: catalog.models
        .filter((m) => tower.items.some((i) => i.modelId === m.id))
        .map(({ id, name, status, role, included }) => ({
          id,
          name,
          status,
          role,
          included,
          kind: "component",
        })),
    }),
  };
  const read = (current: Build) =>
    readRecommendationImport(source, reference, current, prices);
  let raw = saved ? JSON.stringify(saved) : null;
  const disk = {
    getItem: () => raw,
    setItem: vi.fn((_key: string, value: string) => {
      raw = value;
    }),
  };
  const store = openBuildStore(
    (build, prior) => readBuildPrices(prices, build, prior),
    () => disk,
  );
  return { catalog, reference, source, read, store, disk, prices };
}
it("importa de uma vez e desfaz sem persistir dados comerciais", async () => {
  const { store, read, disk } = setup();
  const result = await importRecommendation(store, context, read);
  expect(result.status).toBe("applied");
  if (result.status !== "applied") throw Error();
  expect(result.build).toMatchObject({
    profile,
    origin,
    budgetCents: 500000,
    editRevision: 1,
  });
  expect(result.build.items).toHaveLength(6);
  expect(disk.setItem).toHaveBeenCalledTimes(1);
  expect(disk.getItem()).not.toMatch(/https|pixCents|attemptId|included/);
  expect(await result.undo()).toMatchObject({
    status: "undone",
    build: { editRevision: 2, items: [] },
  });
  store.close();
});

const saved: Build = {
  formatVersion: 1,
  editRevision: 5,
  updatedAt: catalogClock().toISOString(),
  origin: { id: "outra", revision: 3 },
  items: [
    { kind: "component", modelId: "fan", quantity: 2, mode: "reuse" },
    { kind: "peripheral", modelId: "monitor", quantity: 1, mode: "buy" },
    { kind: "accessory", modelId: "cabo", quantity: 1, mode: "reuse" },
  ],
};
it("compara outra origem e ventoinhas, cancela sem escrita e protege contra outra aba", async () => {
  const { store, read, disk } = setup(saved);
  const preview = await importRecommendation(store, context, read);
  if (preview.status !== "confirmation") throw Error(preview.status);
  expect(preview.impact.pc?.knownCents).toBe(442000);
  expect(preview.removed).toEqual([saved.items[0]]);
  expect(preview.proposedBuild.items).toEqual(
    expect.arrayContaining(saved.items.slice(1)),
  );
  await preview.decide("cancel");
  expect(disk.setItem).not.toHaveBeenCalled();
  const next = await importRecommendation(store, context, read);
  if (next.status !== "confirmation") throw Error();
  disk.setItem(
    "",
    JSON.stringify({ ...saved, editRevision: 6, budgetCents: 10 }),
  );
  expect((await next.decide("confirm")).status).toBe("conflict");
  expect(disk.setItem).toHaveBeenCalledTimes(1);
  store.close();
});
it("mantém ofertas válidas e reaproveitamento e confirma alteração de teto", async () => {
  const first = setup();
  const result = await importRecommendation(first.store, context, first.read);
  if (result.status !== "applied") throw Error();
  const current = {
    ...result.build,
    budgetCents: 480000,
    items: result.build.items.map((item) => {
      if (item.modelId === "cpu")
        return { ...item, offerId: "alternativa", mode: "buy" as const };
      if (item.modelId === "memory")
        return {
          kind: item.kind,
          modelId: item.modelId,
          quantity: item.quantity,
          mode: "reuse" as const,
        };
      return item;
    }),
  };
  const { store, read } = setup(current);
  const preview = await importRecommendation(store, context, read);
  if (preview.status !== "confirmation") throw Error(preview.status);
  expect(preview.proposedBuild.items).toEqual(current.items);
  expect(preview.impact.pc?.knownCents).toBe(397000);
  expect(await preview.decide("confirm")).toMatchObject({
    status: "applied",
    build: { budgetCents: 500000, editRevision: 2 },
  });
  expect(await importRecommendation(store, context, read)).toMatchObject({
    status: "unchanged",
  });
  first.store.close();
  store.close();
});
it("não confirma a importação sem persistir", async () => {
  const { store, read, disk } = setup();
  disk.setItem.mockImplementation(() => {
    throw Error();
  });
  expect((await importRecommendation(store, context, read)).status).not.toBe(
    "applied",
  );
  expect(store.getSnapshot().build.items).toEqual([]);
  store.close();
});

it("bloqueia referência adulterada, oferta ausente e revisão retirada", async () => {
  const { store, reference, source, catalog, read, disk } = setup();
  const part = reference.items[0];
  if (!part) throw Error();
  for (const change of [
    { unitsPerKit: 2 },
    { quantity: 3 },
    { included: [] },
    { offerId: "oferta-memory" },
  ]) {
    const original = { ...part };
    Object.assign(part, change);
    expect((await importRecommendation(store, context, read)).status).toBe(
      "unavailable",
    );
    Object.assign(part, original);
  }
  const tower = catalog.configurations[0];
  if (!tower) throw Error();
  tower.status = "archived";
  expect((await importRecommendation(store, context, read)).status).toBe(
    "unavailable",
  );
  source.load.mockClear();
  Object.assign(reference, {
    attemptId: "tentativa",
    url: "https://loja.example",
  });
  expect((await importRecommendation(store, context, read)).status).toBe(
    "unavailable",
  );
  expect(source.load).not.toHaveBeenCalled();
  expect(disk.setItem).not.toHaveBeenCalled();
  store.close();
});

it("reconfere a oferta entre prévia e confirmação", async () => {
  const { store, read, reference, catalog, disk } = setup();
  reference.confirmedTotalCents = 1;
  const preview = await importRecommendation(store, context, read);
  if (preview.status !== "confirmation") throw Error(preview.status);
  const offer = catalog.offers[0];
  if (!offer) throw Error();
  offer.pixCents += 100;
  expect((await preview.decide("confirm")).status).toBe("stale");
  expect(disk.setItem).not.toHaveBeenCalled();
  store.close();
});

it("reavalia dependências com os opcionais e não apaga escolhas posteriores ao desfazer", async () => {
  const { store, read, disk } = setup({
    ...saved,
    items: saved.items.slice(1),
  });
  const assess = vi.fn(() => ({
    compatibility: "conflict" as const,
    conflicts: ["monitor"],
  }));
  const preview = await importRecommendation(
    store,
    { ...context, assess },
    read,
  );
  if (preview.status !== "confirmation") throw Error(preview.status);
  expect(assess).toHaveBeenCalledWith(expect.anything(), preview.proposedBuild);
  const result = await preview.decide("confirm");
  if (result.status !== "applied") throw Error(result.status);
  disk.setItem(
    "",
    JSON.stringify({ ...result.build, editRevision: 7, budgetCents: 10 }),
  );
  expect((await result.undo()).status).toBe("stale");
  expect(store.getSnapshot().build.budgetCents).toBe(10);
  store.close();
});

it("preserva a avaliação de estudo sem jogo e mantém o modelo se a oferta sumir", async () => {
  const { reference, catalog, store, read } = setup();
  const study = { purpose: "study-work", workload: "cotidiano" };
  Object.assign(reference, { profile: study });
  const result = await importRecommendation(store, context, read);
  if (result.status !== "applied") throw Error(result.status);
  expect(result.build.profile).toEqual(study);
  const cpu = catalog.offers.find((offer) => offer.id === "oferta-cpu");
  if (!cpu) throw Error();
  cpu.inStock = false;
  await store.refresh();
  expect(store.getSnapshot()).toMatchObject({
    build: result.build,
    prices: {
      status: "available",
      items: expect.arrayContaining([
        expect.objectContaining({
          modelId: "cpu",
          status: "selection-unavailable",
        }),
      ]),
    },
  });
  store.close();
});
it("exige prévia se o custo ultrapassa o teto, mesmo sem alteração de preço", async () => {
  const { reference, store, read, disk } = setup();
  reference.budgetCents = 400000;
  const preview = await importRecommendation(store, context, read);
  expect(preview).toMatchObject({
    status: "confirmation",
    impact: { overBudgetCents: 42000 },
  });
  expect(disk.setItem).not.toHaveBeenCalled();
  store.close();
});

it("mostra a prévia se a cotação da montagem já diverge da consulta do Guiado", async () => {
  const { prices, store, read, disk } = setup();
  const original = prices.load;
  prices.load = async () => {
    const data = await original();
    return {
      ...data,
      offers: data.offers.map((o) =>
        o.id === "oferta-cpu" ? { ...o, pixCents: o.pixCents + 100 } : o,
      ),
    };
  };
  const preview = await importRecommendation(store, context, read);
  expect(preview).toMatchObject({
    status: "confirmation",
    impact: { pc: { knownCents: 442100 } },
  });
  expect(disk.setItem).not.toHaveBeenCalled();
  store.close();
});

it("protege a edição durante a leitura sem mudanças e a falha ao desfazer", async () => {
  const { store, read, disk } = setup();
  const first = await importRecommendation(store, context, read);
  if (first.status !== "applied") throw Error();
  disk.setItem.mockImplementationOnce(() => {
    throw Error();
  });
  expect((await first.undo()).status).toBe("conflict");
  expect(store.getSnapshot().build).toEqual(first.build);
  const concurrent = await importRecommendation(
    store,
    context,
    async (base) => {
      const result = await read(base);
      disk.setItem(
        "",
        JSON.stringify({ ...first.build, editRevision: 2, items: [] }),
      );
      return result;
    },
  );
  expect(concurrent.status).toBe("conflict");
  store.close();
});
it("preserva escolhas distintas ocultas pelo agrupamento do vendedor", async () => {
  const { store, read, reference, catalog } = setup();
  const offer = catalog.offers.find((o) => o.id === "oferta-cpu");
  const part = reference.items.find((i) => i.modelId === "cpu");
  if (!offer || !part) throw Error();
  catalog.offers.push(
    { ...offer, id: "outra", pixCents: 103000 },
    { ...offer, id: "terceira", pixCents: 104000 },
  );
  part.offerId = "outra";
  reference.confirmedTotalCents = 443000;
  const result = await importRecommendation(store, context, read);
  if (result.status !== "applied") throw Error(result.status);
  part.offerId = "terceira";
  reference.confirmedTotalCents = 444000;
  expect((await importRecommendation(store, context, read)).status).toBe(
    "unchanged",
  );
  expect(store.getSnapshot().build.items).toContainEqual(
    expect.objectContaining({ offerId: "outra" }),
  );
  store.close();
});
it("recusa entrada inválida antes da consulta sem propagar erro bruto", async () => {
  const { source, prices, store, reference } = setup();
  const [first] = reference.items;
  if (!first) throw Error();
  for (const input of [
    {},
    { ...reference, items: [] },
    { ...reference, items: [...reference.items, first] },
    { ...reference, items: [{ ...first, offerId: undefined }] },
  ]) {
    expect(
      await readRecommendationImport(
        source,
        input,
        store.getSnapshot().build,
        prices,
      ),
    ).toBeUndefined();
  }
  expect(source.load).not.toHaveBeenCalled();
  store.close();
});

it.each([
  { ...profile, priority: "qualidade" },
  { ...profile, game: "valorant" },
  { ...profile, game: "valorant", priority: "qualidade" },
  { purpose: "study-work", workload: "multitarefa" },
])("preserva o perfil %o", async (usage) => {
  const { reference, store, read } = setup(undefined, "workload" in usage);
  Object.assign(reference, { profile: usage });
  const result = await importRecommendation(store, context, read);
  expect(result).toMatchObject({
    status: "applied",
    build: { profile: usage },
  });
  store.close();
});

it("confere a origem dentro da transação antes de gravar", async () => {
  const { store, read, disk } = setup();
  const result = await importRecommendation(store, context, read, () => false);
  expect(result.status).toBe("cancelled");
  expect(disk.setItem).not.toHaveBeenCalled();
  store.close();
});

function swapSetup() {
  const { store, disk, reference, source, catalog, prices } = setup();
  const selected = catalog.offers.find((o) => o.modelId === "cpu");
  const cpu = reference.items.find((i) => i.modelId === "cpu");
  if (!selected || !cpu) throw Error();
  catalog.offers.push({ ...selected, id: "escolhida", pixCents: 113000 });
  cpu.offerId = "escolhida";
  reference.confirmedTotalCents = 453000;
  const offer = {
    ...selected,
    modelId: "outra-cpu",
    id: "alternativa",
    pixCents: 64900,
  };
  const choice = {
    id: offer.modelId,
    target: "cpu",
    role: "cpu",
    quantity: 1,
    offerId: offer.id,
  };
  const load = async () => {
    const slice = await prices.load();
    const original = slice.models.find((m) => m.id === "cpu");
    if (!original) throw Error();
    return {
      ...slice,
      models: [
        ...slice.models.filter((m) => m.id !== "cpu"),
        { ...original, id: offer.modelId, name: "Outro processador" },
      ],
      offers: [
        ...slice.offers.filter((o) => o.modelId !== "cpu"),
        offer,
        { ...offer, id: "minha-loja", pixCents: 68900 },
      ],
    };
  };
  const read = (build: Build) =>
    readRecommendationImport(source, { ...reference, choice }, build, {
      ...prices,
      load,
    });
  return { store, disk, read, offer, choice, catalog };
}
it("compara com a oferta escolhida e exige uma confirmação mesmo sem PC", async () => {
  const { store, disk, read } = swapSetup();
  const preview = await importRecommendation(store, context, read);
  expect(preview).toMatchObject({
    status: "confirmation",
    impact: {
      exchange: { differenceCents: -48100 },
      pc: { knownCents: 404900 },
      balanceCents: 95100,
    },
  });
  expect(disk.setItem).not.toHaveBeenCalled();
  if (preview.status !== "confirmation") throw Error();
  expect(await preview.decide("confirm")).toMatchObject({
    status: "applied",
    build: {
      editRevision: 1,
      items: expect.arrayContaining([
        expect.objectContaining({ modelId: "outra-cpu" }),
      ]),
    },
  });
  expect(disk.setItem).toHaveBeenCalledTimes(1);
  store.close();
});

it("reconfere a troca mais cara, cancela e invalida a prévia quando o preço muda", async () => {
  const { store, read, disk, offer } = swapSetup();
  offer.pixCents = 184900;
  const preview = await importRecommendation(store, context, read);
  expect(preview).toMatchObject({
    status: "confirmation",
    impact: { exchange: { differenceCents: 71900 }, overBudgetCents: 24900 },
  });
  if (preview.status !== "confirmation") throw Error();
  expect((await preview.decide("cancel")).status).toBe("cancelled");
  const second = await importRecommendation(store, context, read);
  if (second.status !== "confirmation") throw Error();
  offer.pixCents++;
  expect((await second.decide("confirm")).status).toBe("stale");
  expect(disk.setItem).not.toHaveBeenCalled();
  store.close();
});
it("não usa a loja mais barata se a oferta escolhida estiver indisponível", async () => {
  const { store, read, choice } = swapSetup();
  choice.offerId = "indisponivel";
  const preview = await importRecommendation(store, context, read);
  expect(preview).toMatchObject({
    status: "confirmation",
    impact: {
      pc: { status: "subtotal", pending: 1, knownCents: 340000 },
      exchange: { differenceCents: undefined },
    },
  });
  store.close();
});
it("a troca que coincide com a montagem atual também pede confirmação sem duplicar a escrita", async () => {
  const { store, read, disk } = swapSetup();
  const first = await importRecommendation(store, context, read);
  if (first.status !== "confirmation") throw Error();
  await first.decide("confirm");
  const second = await importRecommendation(store, context, read);
  expect(second.status).toBe("confirmation");
  if (second.status !== "confirmation") throw Error();
  expect((await second.decide("confirm")).status).toBe("unchanged");
  expect(disk.setItem).toHaveBeenCalledTimes(1);
  store.close();
});

it("mantém Já possuo no PC idêntico à proposta e separa a diferença da peça do impacto na montagem", async () => {
  const { read, store } = swapSetup();
  const base = store.getSnapshot().build;
  const result = await read(base);
  if (!result) throw Error();
  const current: Build = {
    ...base,
    items: result.command.items.map((item) =>
      item.modelId === "outra-cpu"
        ? {
            kind: "component",
            modelId: item.modelId,
            mode: "reuse",
            quantity: 1,
          }
        : item,
    ),
  };
  const next = await read(current);
  expect(next?.command.items).toEqual(current.items);
  expect(next?.impact).toMatchObject({
    pc: { knownCents: 340000 },
    differenceCents: 0,
    exchange: { retained: true, differenceCents: -113000 },
  });
  store.close();
});
it("não calcula diferença pela oferta de outra loja quando a original some", async () => {
  const { read, store, catalog } = swapSetup();
  catalog.offers = catalog.offers.filter((o) => o.id !== "escolhida");
  const result = await read(store.getSnapshot().build);
  expect(result?.impact).toMatchObject({
    pc: { knownCents: 404900 },
    exchange: { previousCents: undefined, differenceCents: undefined },
  });
  store.close();
});

it("preserva a oferta válida na montagem idêntica e distingue os dois impactos", async () => {
  const { read, store } = swapSetup();
  const base = store.getSnapshot().build;
  const result = await read(base);
  if (!result) throw Error();
  const items = result.command.items.map((item) =>
    item.modelId === "outra-cpu" ? { ...item, offerId: "minha-loja" } : item,
  );
  const next = await read({ ...base, items });
  expect(next?.command.items).toEqual(items);
  expect(next?.impact).toMatchObject({
    differenceCents: 0,
    exchange: { retained: true, nextCents: 68900, differenceCents: -44100 },
  });
  store.close();
});

it("respeita a loja da Busca quando a montagem usa oferta automática", async () => {
  const { read, store } = swapSetup();
  const base = store.getSnapshot().build;
  const result = await read(base);
  if (!result) throw Error();
  const items = result.command.items.map((item) =>
    item.modelId === "outra-cpu" ? { ...item, offerId: undefined } : item,
  );
  const next = await read({ ...base, items });
  expect(next?.impact.exchange?.retained).toBe(false);
  expect(next?.command.items).toEqual(result.command.items);
  store.close();
});

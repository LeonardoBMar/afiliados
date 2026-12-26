import { expect, it, vi } from "vitest";
import { pcAndPeripheralScenario } from "../../mocks/build";
import {
  createCatalog,
  isGamingProfile,
  createDetailedCompositionCatalog,
} from "../../mocks/catalog";
import { catalogClock } from "../../mocks/catalog-clock";
import { marketplace, offer, partnerId } from "../../mocks/stores";
import { catalogSchema } from "../catalog/schemas";
import { readBuildImpact, readBuildPrices } from "./pricing";

const build = { formatVersion: 1, editRevision: 0, items: [] };
const disk = {
  modelId: "ssd",
  kind: "component",
  mode: "buy",
  quantity: 1,
} as const;
const store = marketplace("loja-a", "Loja A", "Parceiro A");
const model = {
  id: "ssd",
  name: "SSD",
  role: "storage",
  kind: "component",
  status: "published",
};
const data = {
  stores: [store],
  models: [model],
  offers: [offer("ssd", 1, 50000)],
};
function source(response: unknown = data) {
  return { clock: catalogClock, load: vi.fn(async () => response) };
}

it("valida antes da consulta e dispensa a fonte para a montagem vazia", async () => {
  const catalog = source();
  await expect(
    readBuildPrices(catalog, { ...build, items: [{ ...disk, quantity: 0 }] }),
  ).rejects.toThrow();
  expect(await readBuildPrices(catalog, build)).toEqual({ status: "empty" });
  expect(catalog.load).not.toHaveBeenCalled();
});

it("consulta só os modelos, sem perfil, e separa falta de oferta de falha da fonte", async () => {
  const input = { ...build, items: [disk] };
  const catalog = source({ ...data, offers: [] });
  expect(await readBuildPrices(catalog, input)).toMatchObject({
    status: "available",
    items: [{ status: "no-offer" }],
    pc: { status: "subtotal", knownCents: 0, pending: 1 },
  });
  expect(catalog.load).toHaveBeenCalledWith({
    kind: "models",
    modelIds: ["ssd"],
  });
  expect(await readBuildPrices(source({ ...data, stores: [] }), input)).toEqual(
    { status: "unavailable" },
  );
  catalog.load.mockRejectedValueOnce(new Error("indisponível"));
  expect(await readBuildPrices(catalog, input)).toEqual({
    status: "unavailable",
  });
});

const selected = { ...build, items: [{ ...disk, offerId: "partner" }] };
const partner = {
  ...offer("ssd", 1, 55000),
  id: "partner",
  sellerId: partnerId,
  affiliate: true,
};
it("mostra alternativas válidas da quantidade exata mesmo com outra peça sem preço", async () => {
  const pair = { ...offer("ssd", 2, 88000), id: "par" };
  const alternative = { ...partner, quantity: 2, pixCents: 90000 };
  const expired = {
    ...pair,
    id: "vencida",
    pixCents: 80000,
    checkedAt: "2026-12-12T15:00:00Z",
  };
  const catalog = source({
    ...data,
    models: [model, { ...model, id: "ssd-2" }],
    offers: [...data.offers, alternative, expired, pair],
  });
  const input = {
    ...build,
    items: [
      { ...disk, quantity: 2 },
      { ...disk, modelId: "ssd-2" },
    ],
    budgetCents: 89000,
  };
  const first = await readBuildPrices(catalog, input);
  expect(first).toMatchObject({
    items: [
      {
        offer: { id: "par" },
        alternatives: [
          {
            id: "partner",
            seller: "Parceiro A",
            affiliate: true,
            pixCents: 90000,
            selection: expect.any(String),
          },
        ],
      },
      { status: "no-offer", alternatives: [] },
    ],
    balanceCents: 1000,
  });
  if (first.status !== "available") throw Error("Sem preços");
  const chosen = await readBuildPrices(catalog, {
    ...input,
    items: [{ ...disk, quantity: 2, offerId: "partner" }, input.items[1]],
  });
  expect(chosen).toMatchObject({
    items: [
      {
        offer: first.items[0]?.alternatives[0],
        alternatives: [first.items[0]?.offer],
      },
      first.items[1],
    ],
    pc: { knownCents: 90000, pending: 1 },
    balanceCents: -1000,
  });
});

it("mantém a opção mais cara e exige nova escolha se mudar ou desaparecer", async () => {
  const read = (change: Partial<typeof partner>) =>
    readBuildPrices(
      source({ ...data, offers: [...data.offers, { ...partner, ...change }] }),
      selected,
    );
  const first = await read({});
  expect(first).toMatchObject({
    items: [
      {
        status: "priced",
        reference: { pixCents: 50000 },
        offer: { pixCents: 55000, seller: "Parceiro A" },
      },
    ],
    pc: { knownCents: 55000 },
  });
  expect(JSON.stringify(first)).not.toContain("https://");
  if (first.status !== "available") throw Error("Sem preços");
  const prior = first.items[0]?.offer?.selection;
  expect(prior).toBeTruthy();
  const changed = await readBuildPrices(
    source({
      ...data,
      offers: [...data.offers, { ...partner, pixCents: 56000 }],
    }),
    selected,
    [{ modelId: "ssd", selection: prior }],
  );
  expect(changed).toMatchObject({
    items: [
      {
        status: "changed",
        offer: { pixCents: 56000 },
        alternatives: [{ pixCents: 50000 }],
      },
    ],
    pc: { knownCents: 0, pending: 1 },
  });
  expect(await read({ active: false })).toMatchObject({
    items: [
      {
        status: "selection-unavailable",
        reference: { pixCents: 50000 },
        alternatives: [{ pixCents: 50000 }],
      },
    ],
    pc: { knownCents: 0, pending: 1 },
  });
});
it("preserva a identificação de arquivados e itens próprios sem cobrar por eles", async () => {
  const archived = { ...data, models: [{ ...model, status: "archived" }] };
  expect(await readBuildPrices(source(archived), selected)).toMatchObject({
    items: [{ status: "archived", name: "SSD" }],
    pc: { knownCents: 0, pending: 1 },
  });
  expect(
    await readBuildPrices(source(archived), {
      ...build,
      items: [{ ...disk, mode: "reuse" }],
    }),
  ).toMatchObject({
    items: [{ status: "archived", mode: "reuse" }],
    pc: { knownCents: 0, pending: 0 },
  });
});

it("limita o teto ao PC e conta as funções incluídas sem custo extra", async () => {
  const { budgetCents, pcItems, peripheral, slice } = pcAndPeripheralScenario();
  const result = await readBuildPrices(source(slice), {
    ...build,
    items: [...pcItems, peripheral],
    budgetCents,
  });
  expect(result).toMatchObject({
    pc: { status: "total", knownCents: 442_000, pending: 0 },
    peripherals: { status: "total", knownCents: 85_000 },
    accessories: { status: "empty" },
    combined: { status: "total", knownCents: 527_000 },
    balanceCents: 8000,
  });
});

it("não soma vendedores, aceita um anúncio para dois kits e respeita o vencimento exato", async () => {
  const input = { ...build, items: [{ ...disk, quantity: 2 }] };
  const split = [...data.offers, partner];
  const pair = offer("ssd", 2, 88000);
  pair.id = "par";
  for (const offers of [
    split,
    [...split, { ...pair, checkedAt: "2026-12-12T15:00:00Z" }],
    [{ ...pair, destinationBlocked: true }],
  ]) {
    expect(
      await readBuildPrices(source({ ...data, offers }), input),
    ).toMatchObject({ pc: { pending: 1, knownCents: 0 } });
  }
  expect(
    await readBuildPrices(source({ ...data, offers: [...split, pair] }), input),
  ).toMatchObject({ pc: { pending: 0, knownCents: 88000 } });
});

it("compara a troca na mesma leitura e mostra excesso só das peças", async () => {
  const next = { ...disk, modelId: "ssd-2" };
  const catalog = source({
    stores: [store],
    models: [model, { ...model, id: "ssd-2" }],
    offers: [...data.offers, offer("ssd-2", 1, 62500)],
  });
  const clock = vi.fn(catalogClock);
  const before = { ...build, budgetCents: 60000, items: [disk] };
  const after = { ...before, items: [next] };
  expect(await readBuildImpact({ ...catalog, clock }, before, after)).toEqual({
    compatibility: "unknown",
    differenceCents: 12500,
    overBudgetCents: 2500,
    pc: { status: "subtotal", knownCents: 62500, pending: 0 },
    balanceCents: -2500,
    subtotalCents: 62500,
  });
  expect(catalog.load).toHaveBeenCalledExactlyOnceWith({
    kind: "models",
    modelIds: ["ssd", "ssd-2"],
  });
  expect(clock).toHaveBeenCalledTimes(1);
  expect(
    await readBuildImpact(catalog, before, { ...after, budgetCents: 70000 }),
  ).toMatchObject({ balanceCents: 7500, subtotalCents: 62500 });
  expect(await readBuildImpact(source(), before, after)).toEqual({
    compatibility: "unknown",
    pc: { status: "subtotal", knownCents: 0, pending: 1 },
    balanceCents: 60000,
    subtotalCents: 0,
  });
});

it("não soma centavos além da precisão segura nem cobra reaproveitamento", async () => {
  const accessory = { ...disk, kind: "accessory", modelId: "cabo" };
  const catalog = source({
    ...data,
    models: [
      model,
      { kind: "accessory", id: "cabo", status: "published", name: "Cabo" },
    ],
    offers: [...data.offers, offer("cabo", 1, Number.MAX_SAFE_INTEGER)],
  });
  expect(
    await readBuildPrices(catalog, { ...build, items: [disk, accessory] }),
  ).toEqual({ status: "unavailable" });
  expect(
    await readBuildPrices(catalog, {
      ...build,
      items: [{ ...disk, mode: "reuse" }, accessory],
    }),
  ).toMatchObject({
    pc: { knownCents: 0, pending: 0 },
    accessories: { knownCents: Number.MAX_SAFE_INTEGER },
    combined: { status: "subtotal" },
  });
});

it("calcula a diferença mesmo com uma pendência inalterada em outro item", async () => {
  const missing = { ...disk, modelId: "other" };
  const before = { ...build, items: [missing, disk] };
  const after = { ...build, items: [missing, { ...disk, mode: "reuse" }] };
  expect(await readBuildImpact(source(), before, after)).toMatchObject({
    differenceCents: -50000,
  });
  expect(
    await readBuildImpact(source(), before, {
      ...after,
      items: [{ ...missing, quantity: 2 }],
    }),
  ).not.toHaveProperty("differenceCents");
});

it("reconfere destino e vendedor mesmo quando o ID e o preço continuam iguais", async () => {
  const input = { ...build, items: [disk] };
  const first = await readBuildPrices(source(), input);
  if (first.status !== "available") throw Error("Sem preços");
  const prior = [
    { modelId: "ssd", selection: first.items[0]?.offer?.selection },
  ];
  for (const change of [
    { url: "https://loja-a.example/outro" },
    { sellerId: partnerId },
  ]) {
    const offers = [{ ...data.offers[0], ...change }];
    expect(
      await readBuildPrices(source({ ...data, offers }), input, prior),
    ).toMatchObject({ items: [{ status: "changed" }], pc: { pending: 1 } });
  }
});

it("não considera ventoinha um cooler e exige identificar o tipo de refrigeração", async () => {
  const catalog = createDetailedCompositionCatalog();
  const tower = catalog.configurations[0];
  if (!tower) throw Error("Torre ausente");
  const cooler = catalog.models.find((m) => m.role === "cooling");
  if (!cooler) throw Error("Cooler ausente");
  cooler.subcategory = "fan";
  expect(catalogSchema.safeParse(catalog).success).toBe(false);
  const items = tower.items.map((item) => ({
    ...item,
    kind: "component",
    mode: "reuse",
  }));
  const models = catalog.models
    .filter((m) => items.some((i) => i.modelId === m.id))
    .map(({ id, name, role, included, status }) => ({
      id,
      name,
      role,
      included,
      status,
      kind: "component",
    }));
  const read = (subcategory?: string) =>
    readBuildPrices(
      source({
        stores: [],
        offers: [],
        models: models.map((m) =>
          m.role === "cooling" ? { ...m, subcategory } : m,
        ),
      }),
      { ...build, items },
    );
  expect(await read()).toEqual({ status: "unavailable" });
  expect(await read("fan")).toMatchObject({
    pc: { status: "subtotal", pending: 0 },
  });
  expect(await read("air-cooler")).toMatchObject({
    pc: { status: "total", pending: 0 },
  });
});

it("recusa evidências de uma configuração incompleta ou com perfil duplicado", async () => {
  const catalog = createCatalog("single");
  const tower = catalog.configurations[0];
  if (!tower) throw Error("Torre ausente");
  const input = { ...build, items: [disk] };
  const incomplete = { ...tower, items: [{ modelId: "ssd", quantity: 1 }] };
  expect(
    await readBuildPrices(
      source({ ...data, configurations: [incomplete] }),
      input,
    ),
  ).toEqual({ status: "unavailable" });
  const models = catalog.models.map(({ id, name, status, role, included }) => ({
    id,
    name,
    status,
    role,
    included,
    kind: "component",
  }));
  const items = tower.items.map((part) => ({
    ...part,
    kind: "component",
    mode: "buy",
  }));
  const response = {
    ...catalog,
    models,
    configurations: [
      { ...tower, profiles: [...tower.profiles, ...tower.profiles] },
    ],
  };
  expect(await readBuildPrices(source(response), { ...build, items })).toEqual({
    status: "unavailable",
  });
});

it("confere evidências nos quatro perfis de jogo e nos dois sem jogo", async () => {
  const catalog = createCatalog("single");
  const tower = catalog.configurations[0];
  if (!tower) throw Error("Torre ausente");
  const models = catalog.models.map(({ id, name, status, role, included }) => ({
    id,
    name,
    status,
    role,
    included,
    kind: "component",
  }));
  const items = tower.items.map((part) => ({
    ...part,
    kind: "component",
    mode: "buy",
  }));
  const work = ["cotidiano", "multitarefa"].map((workload) => ({
    purpose: "study-work",
    workload,
    source: "https://referencia.example",
    rationale: "Teste",
    rank: 1,
  }));
  const profiles = [...tower.profiles.filter(isGamingProfile), ...work];
  const response = {
    ...catalog,
    models,
    configurations: [{ ...tower, profiles }],
  };
  const gaming = { game: "cs2", priority: "fluidez", resolution: "1080p" };
  const request = { ...build, items, profile: gaming };
  const noConditions = { ...tower, conditions: undefined };
  expect(
    await readBuildPrices(
      source({ ...response, configurations: [noConditions] }),
      request,
    ),
  ).toEqual({ status: "unavailable" });
  const withoutGraphics = models.map((model) =>
    model.role === "cpu" ? { ...model, included: ["cooling"] } : model,
  );
  expect(
    await readBuildPrices(
      source({ ...response, models: withoutGraphics }),
      request,
    ),
  ).toMatchObject({
    status: "available",
    pc: { status: "subtotal", knownCents: 442000 },
    evidence: undefined,
  });
  for (const change of [{ unitsPerKit: 2 }, { hardwareRevision: "B" }]) {
    const revised = models.map((model) =>
      model.role === "memory" ? { ...model, ...change } : model,
    );
    expect(
      await readBuildPrices(source({ ...response, models: revised }), request),
    ).toMatchObject({ status: "available", evidence: undefined });
  }
  for (const configurations of [
    [{ ...tower, status: "archived" }],
    [
      {
        ...tower,
        conditions: {
          cpu: { included: ["graphics", "cooling"], hardwareRevision: "B" },
        },
      },
    ],
    [tower, { ...tower, id: "outra" }],
    [{ ...tower, profiles: work }],
  ]) {
    expect(
      await readBuildPrices(source({ ...response, configurations }), request),
    ).toMatchObject({ status: "available", evidence: undefined });
  }
  const games = tower.profiles
    .filter(isGamingProfile)
    .map(({ game, priority, resolution }) => ({
      game,
      priority,
      resolution,
    }));
  expect(games).toHaveLength(4);
  for (const profile of [
    ...games,
    ...work.map(({ purpose, workload }) => ({ purpose, workload })),
  ]) {
    expect(
      await readBuildPrices(source(response), { ...build, items, profile }),
    ).toMatchObject({
      evidence: { hasProfile: true, hasBenchmark: "game" in profile },
    });
  }
});

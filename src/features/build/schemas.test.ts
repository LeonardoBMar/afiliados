import { expect, it } from "vitest";
import { buildSchema, countBuildModels } from "./schemas";

const empty = { formatVersion: 1, editRevision: 0, items: [] };

it("aceita uma montagem vazia sem perfil, orçamento ou configuração", () => {
  const build = buildSchema.parse(empty);
  expect(build).toEqual(empty);
  expect(countBuildModels(build)).toBe(0);
});

const drive = {
  kind: "component",
  modelId: "storage",
  quantity: 1,
  mode: "buy",
};

it("conta cada escolha uma vez, mesmo com dois kits, funções incluídas e itens sem oferta", () => {
  const items = [
    { ...drive, modelId: "memory-kit", quantity: 2 },
    { ...drive, modelId: "cpu", mode: "reuse" },
    { ...drive, kind: "peripheral", modelId: "mouse", offerId: "mouse-a" },
    { ...drive, kind: "accessory", modelId: "cable-tie", quantity: 5 },
  ];
  const build = buildSchema.parse({ ...empty, items });
  expect(build.items).toEqual(items);
  expect(countBuildModels(build)).toBe(4);
});

it("exige um único item por modelo após normalizar o identificador", () => {
  const duplicate = { ...drive, modelId: " storage ", mode: "reuse" };
  expect(
    buildSchema.safeParse({ ...empty, items: [drive, duplicate] }).success,
  ).toBe(false);
});

it("preserva a revisão de origem independentemente da edição local", () => {
  const selection = {
    formatVersion: 1,
    editRevision: 7,
    items: [drive],
    origin: { id: "torre-a", revision: 3 },
    budgetCents: 450001,
    profile: { purpose: "study-work", workload: "cotidiano" },
    updatedAt: "2026-12-13T12:00:00-03:00",
  };
  expect(buildSchema.parse(selection)).toEqual(selection);
});

it("mantém SSDs homônimos de 1 e 2 TB distintos, mesmo com o primeiro arquivado", () => {
  const drives = [
    { id: "storage", name: "SSD Nova", capacityGb: 1000, status: "archived" },
    {
      id: "storage-2",
      name: "SSD Nova",
      capacityGb: 2000,
      status: "published",
    },
  ];
  const build = buildSchema.parse({
    ...empty,
    items: drives.map(({ id }) => ({ ...drive, modelId: id })),
  });
  expect(build.items.map((item) => item.modelId)).toEqual([
    "storage",
    "storage-2",
  ]);
  expect(countBuildModels(build)).toBe(2);
});

it.each([
  { purpose: "study-work", workload: "cotidiano" },
  { purpose: "study-work", workload: "multitarefa" },
  { game: "cs2", priority: "fluidez", resolution: "1080p" },
  { game: "cs2", priority: "qualidade", resolution: "1080p" },
  { game: "valorant", priority: "fluidez", resolution: "1080p" },
  { game: "valorant", priority: "qualidade", resolution: "1080p" },
])("preserva o perfil %j sem exigir orçamento ou origem", (profile) => {
  const build = buildSchema.parse({ ...empty, profile, items: [drive] });
  expect(build.profile).toEqual(profile);
  expect(countBuildModels(build)).toBe(1);
});

it.each([
  { modelId: " " },
  { quantity: 0 },
  { quantity: -1 },
  { quantity: 1.5 },
  { quantity: Number.MAX_SAFE_INTEGER + 1 },
  { offerId: " " },
  { mode: "reuse", offerId: "ssd-b" },
  { kind: "prebuilt", offerId: "pc-inteiro" },
  { pixCents: 50000 },
  { url: "https://loja.example" },
])("rejeita escolha inválida ou dados comerciais extras %j", (change) => {
  const items = [{ ...drive, ...change }];
  expect(buildSchema.safeParse({ ...empty, items }).success).toBe(false);
});

it.each([
  { formatVersion: 2 },
  { editRevision: -1 },
  { origin: { id: "torre-a" } },
  { origin: { id: " ", revision: 1 } },
  { origin: { id: "torre-a", revision: 0 } },
  { budgetCents: 0.5 },
  { updatedAt: "2026-12-13T12:00:00" },
  { profile: { purpose: "study-work", workload: "cotidiano", game: "cs2" } },
])("rejeita metadados inválidos %j", (change) => {
  expect(buildSchema.safeParse({ ...empty, ...change }).success).toBe(false);
});

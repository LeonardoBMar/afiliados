import { expect, it, vi } from "vitest";
import { readRecommendedBuild } from "./actions";

vi.mock("server-only", () => ({}));
const runtime = vi.hoisted(() => ({ isDevelopment: true }));
vi.mock("@/lib/env/server", () => runtime);

const build = {
  formatVersion: 1,
  editRevision: 3,
  origin: { id: "torre-a", revision: 1 },
  items: [
    { kind: "component", mode: "reuse", modelId: "cpu", quantity: 1 },
    { kind: "component", mode: "buy", modelId: "memory", quantity: 1 },
    { kind: "peripheral", mode: "buy", modelId: "vector-m2", quantity: 1 },
  ],
};

it("restaura só as peças da revisão, preserva CPU reaproveitada e reconfere dois módulos", async () => {
  const proposal = await readRecommendedBuild(build);
  expect(proposal).toMatchObject({
    status: "available",
    knownCents: 340000,
    pending: 0,
  });
  if (proposal.status !== "available") return;
  expect(proposal.items).toHaveLength(6);
  expect(proposal.items).toContainEqual(build.items[0]);
  expect(proposal.items).toContainEqual({
    kind: "component",
    mode: "buy",
    modelId: "memory",
    quantity: 2,
  });
  expect(proposal.items.every((item) => item.kind === "component")).toBe(true);
});

it("recusa um opcional forjado que duplicaria uma peça na restauração", async () => {
  const items = [
    { kind: "peripheral", mode: "buy", modelId: "cpu", quantity: 1 },
  ];
  await expect(readRecommendedBuild({ ...build, items })).resolves.toEqual({
    status: "unavailable",
  });
});

it("mantém a oferta escolhida como pendência quando sai do catálogo sem trocar de loja", async () => {
  const cpu = {
    kind: "component",
    mode: "buy",
    modelId: "cpu",
    quantity: 1,
    offerId: "retirada",
  };
  const result = await readRecommendedBuild({ ...build, items: [cpu] });
  expect(result).toMatchObject({
    status: "available",
    pending: 1,
    knownCents: 340000,
  });
  if (result.status === "available") expect(result.items).toContainEqual(cpu);
});

it.each([
  undefined,
  { id: "torre-a", revision: 2 },
  { id: "ausente", revision: 1 },
  { ...build.origin, items: [] },
])(
  "não substitui a origem ausente, retirada ou inválida %j",
  async (origin) => {
    await expect(readRecommendedBuild({ ...build, origin })).resolves.toEqual({
      status: "unavailable",
    });
  },
);

it("não expõe a recomendação simulada em produção", async () => {
  runtime.isDevelopment = false;
  try {
    await expect(readRecommendedBuild(build)).resolves.toEqual({
      status: "unavailable",
    });
  } finally {
    runtime.isDevelopment = true;
  }
});

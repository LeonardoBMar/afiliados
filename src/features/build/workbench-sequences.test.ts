import { expect, it, vi } from "vitest";
import { catalogClock } from "@/mocks/catalog-clock";
import {
  readCandidateAssessments,
  readDevelopmentBuild,
  readWorkbenchCompatibility,
} from "./actions";
import { createBuildEditor } from "./operations";
import { planSelection } from "./part-selection";
import type { Choice } from "./part-selection";
import type { Build, BuildItem } from "./schemas";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env/server", () => ({ isDevelopment: true }));

const cpu = {
  kind: "component",
  mode: "buy",
  modelId: "cpu",
  quantity: 1,
} as const;
const board = { ...cpu, modelId: "motherboard" };
const memory = { ...cpu, modelId: "memory", quantity: 2 };
const replacement = { ...cpu, modelId: "cpu-b" };
const socket = "same-socket";
const slots = "enough-physical-memory-slots";

const fiveModules = { ...memory, quantity: 5 };
const ownedBoard = { ...board, mode: "reuse" } as const;
const change = {
  id: "cpu-b",
  role: "cpu",
  quantity: 1,
  target: "cpu",
} as const;
const edit = createBuildEditor({
  clock: catalogClock,
  modelFor,
  confirmQuantity: true,
});

async function verify(
  build: Build,
  items: readonly BuildItem[],
  [knownCents, pending]: [number, number],
  conflicts: string[] = [],
) {
  expect(build.items).toHaveLength(items.length);
  expect(build.items).toEqual(expect.arrayContaining([...items]));
  const prices = await readDevelopmentBuild(build, []);
  if (prices.status !== "available")
    throw new Error("Não foi possível conferir os preços");
  expect(prices.pc).toMatchObject({ knownCents, pending });
  expect(
    prices.items
      .filter((row) => row.status === "no-offer")
      .map((row) => row.modelId),
  ).toEqual(pending ? ["memory"] : []);
  const report = await readWorkbenchCompatibility(build);
  expect(report?.summary.conflicts).toBe(conflicts.length);
  expect(
    report?.occurrences
      .filter((check) => check.status === "conflict")
      .map((check) => check.requirement)
      .sort(),
  ).toEqual(conflicts.toSorted());
}

function modelFor(id: string) {
  if (id === "arc-hub") return { kind: "accessory" } as const;
  if (id === "cpu" || id === "cpu-b") return { role: "cpu" } as const;
  if (id === "motherboard" || id === "memory") return { role: id } as const;
}
async function select(
  build: Build,
  choice: Choice,
  decision?: "cancel" | "confirm",
) {
  const assessments = await readCandidateAssessments(
    build,
    [choice.id],
    choice.quantity,
    choice.target,
  );
  const assessment = assessments?.[choice.id];
  if (!assessment) throw new Error("Avaliação indisponível");
  const result = planSelection(build, choice, modelFor, {
    clock: catalogClock,
    assessment,
  });
  if (!decision) {
    expect(result.status).toBe("applied");
    return result.build;
  }
  expect(assessment.status).toBe("conflict");
  if (result.status !== "confirmation")
    throw new Error("Faltou confirmação da troca");
  const outcome = result.decide(build, decision);
  expect(outcome.status).toBe(decision === "cancel" ? "cancelled" : "applied");
  return outcome.build;
}
async function assemble(first: "cpu" | "motherboard") {
  let build: Build = { formatVersion: 1, editRevision: 0, items: [] };
  build = await select(build, { id: first, role: first, quantity: 1 });
  if (first === "cpu") await verify(build, [cpu], [102_000, 0]);
  else await verify(build, [board], [82_000, 0]);
  const second = first === "cpu" ? "motherboard" : "cpu";
  build = await select(build, { id: second, role: second, quantity: 1 });
  await verify(build, [cpu, board], [184_000, 0]);
  build = await select(build, { id: "memory", role: "memory", quantity: 2 });
  await verify(build, [cpu, board, memory], [240_000, 0]);
  const before = structuredClone(build);
  build = await select(build, change, "cancel");
  expect(build).toEqual(before);
  await verify(build, [cpu, board, memory], [240_000, 0]);
  return build;
}

function increaseMemory(build: Build) {
  const proposal = edit(build, {
    type: "quantity",
    modelId: "memory",
    quantity: 5,
  });
  if (proposal.status !== "confirmation")
    throw new Error("Faltou confirmação da quantidade");
  const result = proposal.decide(build, "confirm");
  expect(result.status).toBe("applied");
  return result.build;
}

async function combineConflicts(initial: Build, next: "troca" | "quantidade") {
  let build: Build;
  if (next === "troca") {
    build = await select(initial, change, "confirm");
    await verify(build, [replacement, board, memory], [188_000, 0], [socket]);
    build = increaseMemory(build);
  } else {
    build = increaseMemory(initial);
    await verify(build, [cpu, board, fiveModules], [184_000, 1], [slots]);
    build = await select(build, change, "confirm");
  }
  await verify(
    build,
    [replacement, board, fiveModules],
    [132_000, 1],
    [socket, slots],
  );
  const reuse = edit(build, {
    type: "mode",
    modelId: "motherboard",
    mode: "reuse",
  });
  expect(reuse.status).toBe("applied");
  await verifyAfterRemoval(reuse.build, "none");
  return reuse.build;
}

// Com a placa reaproveitada, apenas a CPU B tem custo conhecido.
// Retirar a placa elimina ambos os conflitos, mas não resolve o preço da memória.
async function verifyAfterRemoval(
  build: Build,
  removed: "memory" | "motherboard" | "none",
) {
  switch (removed) {
    case "memory":
      return verify(build, [replacement, ownedBoard], [50_000, 0], [socket]);
    case "motherboard":
      return verify(build, [replacement, fiveModules], [50_000, 1]);
    case "none":
      return verify(
        build,
        [replacement, ownedBoard, fiveModules],
        [50_000, 1],
        [socket, slots],
      );
  }
}

const sequences = [];
for (const first of ["cpu", "motherboard"] as const) {
  for (const next of ["troca", "quantidade"] as const) {
    for (const removed of ["memory", "motherboard"] as const) {
      sequences.push({ first, next, removed });
    }
  }
}
const undoCases = [
  { mode: "immediate", label: "imediato" },
  { mode: "later", label: "revisão posterior" },
  { mode: "parallel", label: "mesma revisão" },
] as const satisfies readonly {
  mode: "immediate" | "later" | "parallel";
  label: string;
}[];

for (const { mode, label } of undoCases) {
  it.each(sequences)(
    `início $first · $next primeiro · remover $removed · desfazer ${label}`,
    async ({ first, next, removed }) => {
      const build = await combineConflicts(await assemble(first), next);
      const removal = edit(build, { type: "remove", modelId: removed });
      if (removal.status !== "applied") throw new Error("Falha ao remover");
      await verifyAfterRemoval(removal.build, removed);
      if (mode === "immediate") {
        const restored = removal.undo(removal.build);
        expect(restored.status).toBe("undone");
        await verifyAfterRemoval(restored.build, "none");
        return;
      }

      // A segunda aba pode ter lido a montagem antes ou depois da remoção.
      const simultaneous = mode === "parallel";
      const current = simultaneous ? build : removal.build;
      const expectedRemoval = simultaneous ? "none" : removed;
      const concurrent = edit(current, {
        type: "budget",
        budgetCents: 450_000,
      });
      expect(concurrent.status).toBe("applied");
      const before = structuredClone(concurrent.build);
      expect(before.editRevision).toBe(
        removal.build.editRevision + (simultaneous ? 0 : 1),
      );
      expect(before.budgetCents).toBe(450_000);
      await verifyAfterRemoval(before, expectedRemoval);
      const refused = removal.undo(concurrent.build);
      expect(refused).toEqual({ status: "stale", build: before });
      await verifyAfterRemoval(refused.build, expectedRemoval);
    },
  );
}

it("preserva o hub e seu custo separado ao adicionar, trocar e retirar o PC", async () => {
  const empty: Build = {
    formatVersion: 1,
    editRevision: 0,
    budgetCents: 150_000,
    items: [],
  };
  const hub = { ...cpu, kind: "accessory", modelId: "arc-hub" } as const;
  const standalone = edit(empty, { type: "add", item: hub }).build;
  expect(
    (await readWorkbenchCompatibility(standalone))?.evidence.power.capacity
      .modelIds,
  ).toEqual([]);
  const first = edit(standalone, { type: "add", item: cpu }).build;
  expect(
    (await readWorkbenchCompatibility(first))?.evidence.power.demand.watts,
  ).toBe(70);
  expect(await readDevelopmentBuild(first, [])).toMatchObject({
    status: "available",
    pc: { knownCents: 102_000 },
    accessories: { knownCents: 8900 },
    balanceCents: 48_000,
  });
  const proposal = edit(first, {
    type: "replace",
    modelId: "cpu",
    item: replacement,
  });
  if (proposal.status !== "confirmation")
    throw new Error("Faltou confirmação da troca");
  const next = proposal.decide(first, "confirm").build;
  expect(
    (await readWorkbenchCompatibility(next))?.evidence.power.demand,
  ).toMatchObject({
    coverage: "partial",
    watts: 5,
    missing: ["cpu-b"],
  });
  const last = edit(next, { type: "remove", modelId: "cpu-b" }).build;
  expect(last.items).toEqual([hub]);
  expect(
    (await readWorkbenchCompatibility(last))?.evidence.power.capacity.modelIds,
  ).toEqual([]);
  expect(await readDevelopmentBuild(last, [])).toMatchObject({
    status: "available",
    combined: { knownCents: 8900 },
    balanceCents: 150_000,
  });
});

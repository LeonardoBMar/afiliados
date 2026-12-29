import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { createBuildEditor } from "./operations";
import { buildSchema, type BuildItem } from "./schemas";

const base = buildSchema.parse({
  formatVersion: 1,
  editRevision: 5,
  items: [],
  origin: { id: "torre-a", revision: 3 },
  budgetCents: 450000,
});
const clock = () => new Date("2026-12-13T15:00:00Z");
const disk: BuildItem = {
  kind: "component",
  modelId: "ssd",
  quantity: 1,
  mode: "buy",
  offerId: "ssd-a",
};
const add = (item: BuildItem) => ({ type: "add", item }) as const;
const context = {
  clock,
  modelFor(id: string) {
    if (id === "mouse") return { kind: "peripheral" } as const;
    if (id.startsWith("cpu")) return { role: "cpu" } as const;
    if (id.startsWith("fan"))
      return { role: "cooling", subcategory: "fan" } as const;
    if (id === "cooler")
      return { role: "cooling", subcategory: "air-cooler" } as const;
    if (id === "liquid")
      return { role: "cooling", subcategory: "liquid-cooler" } as const;
    return { role: "storage" } as const;
  },
};
const edit = createBuildEditor(context);

it("adiciona uma vez e consulta a escolha original ao repetir a adição", () => {
  const first = edit(base, add(disk));
  expect(first.status).toBe("applied");
  expect(first.build).toEqual({
    ...base,
    editRevision: 6,
    updatedAt: clock().toISOString(),
    items: [disk],
  });
  const again = edit(
    first.build,
    add({ ...disk, quantity: 2, mode: "buy", offerId: "ssd-b" }),
  );
  expect(again).toMatchObject({
    status: "existing",
    item: disk,
    build: first.build,
  });
  expect(base.items).toEqual([]);
});

const selected = { ...base, items: [disk] };
it("volta ao menor preço só na linha escolhida e permite desfazer a troca", () => {
  const other = { ...disk, modelId: "ssd-2", offerId: "ssd-b" };
  const current = { ...base, items: [disk, other] };
  const command = { type: "offer", modelId: "ssd", offerId: null } as const;
  const reset = edit(current, command);
  expect(reset.status).toBe("applied");
  if (reset.status !== "applied") throw Error("Oferta não alterada");
  expect(reset.compositionChanged).toBe(false);
  expect(reset.build.items).toStrictEqual([
    { modelId: "ssd", kind: "component", quantity: 1, mode: "buy" },
    other,
  ]);
  expect(edit(reset.build, command).status).toBe("unchanged");
  expect(reset.undo(reset.build).build.items).toEqual(current.items);
});

it("separa quantidade, oferta e reaproveitamento sem carregar uma oferta antiga", () => {
  const quantity = edit(selected, {
    type: "quantity",
    modelId: "ssd",
    quantity: 2,
  });
  expect(quantity.build.items).toEqual([
    { kind: "component", modelId: "ssd", mode: "buy", quantity: 2 },
  ]);
  expect(quantity).toMatchObject({
    compositionChanged: true,
    build: { origin: base.origin },
  });
  const offer = edit(quantity.build, {
    type: "offer",
    modelId: "ssd",
    offerId: "pair",
  });
  expect(offer).toMatchObject({
    compositionChanged: false,
    build: { items: [{ offerId: "pair" }] },
  });
  const owned = edit(offer.build, {
    type: "mode",
    modelId: "ssd",
    mode: "reuse",
  });
  expect(owned).toMatchObject({
    compositionChanged: false,
    build: { origin: base.origin },
  });
  expect(owned.build.items).toEqual([
    { kind: "component", modelId: "ssd", quantity: 2, mode: "reuse" },
  ]);
  expect(
    edit(owned.build, { type: "offer", modelId: "ssd", offerId: "pair" })
      .status,
  ).toBe("invalid");
  expect(
    edit(owned.build, { type: "mode", modelId: "ssd", mode: "buy" }).build
      .items,
  ).toEqual(quantity.build.items);
});

const mouse: BuildItem = {
  kind: "peripheral",
  modelId: "mouse",
  quantity: 1,
  mode: "buy",
};
const mixed = { ...selected, items: [disk, mouse] };
it("remove só o alvo e invalida a reversão após qualquer edição posterior", () => {
  const removed = edit(mixed, { type: "remove", modelId: "ssd" });
  if (removed.status !== "applied") throw Error("Remoção recusada");
  expect(removed.build.items).toEqual([mouse]);
  const restored = removed.undo(removed.build);
  expect(restored.build).toEqual({
    ...mixed,
    editRevision: 7,
    updatedAt: clock().toISOString(),
  });
  const newer = edit(removed.build, {
    type: "quantity",
    modelId: "mouse",
    quantity: 2,
  });
  expect(newer).toMatchObject({ compositionChanged: false });
  expect(removed.undo(newer.build)).toMatchObject({
    status: "stale",
    build: newer.build,
  });
  expect(removed.undo(restored.build).status).toBe("stale");
});

it("informa quantos modelos serão limpos e só apaga após confirmar na mesma revisão", () => {
  const pending = edit(mixed, { type: "clear" });
  if (pending.status !== "confirmation") throw Error("Faltou confirmação");
  expect(pending.count).toBe(2);
  expect(pending.decide(mixed, "cancel").build).toEqual(mixed);
  const newer = edit(mixed, { type: "remove", modelId: "mouse" }).build;
  expect(pending.decide(newer, "confirm")).toEqual({
    status: "stale",
    build: newer,
  });
  expect(pending.decide(mixed, "confirm").build).toEqual({
    formatVersion: 1,
    editRevision: 6,
    items: [],
    updatedAt: clock().toISOString(),
  });
});

const part = (modelId: string): BuildItem => ({
  kind: "component",
  modelId,
  quantity: 1,
  mode: "buy",
});
const cpu = part("cpu");
const cpu2 = part("cpu-2");
const fan = part("fan");
const cooler = part("cooler");

it("compara a troca exclusiva antes de confirmar e permite desfazer", () => {
  const start = { ...base, items: [cpu, mouse] };
  const pending = edit(start, add(cpu2));
  if (pending.status !== "confirmation") throw Error("Troca sem confirmação");
  expect(pending).toMatchObject({
    previous: cpu,
    proposed: cpu2,
    build: start,
  });
  expect(pending.decide(start, "cancel").build).toEqual(start);
  const swapped = pending.decide(start, "confirm");
  if (swapped.status !== "applied") throw Error("Troca recusada");
  expect(swapped.build.items).toEqual([cpu2, mouse]);
  expect(swapped.compositionChanged).toBe(true);
  expect(swapped.undo(swapped.build).build.items).toEqual(start.items);
  expect(
    edit(start, { type: "quantity", modelId: "cpu", quantity: 2 }).status,
  ).toBe("invalid");
});

it("distingue ventoinhas do cooler e exige o alvo certo entre múltiplos modelos", () => {
  const current = { ...base, items: [cooler, fan, disk, part("hdd")] };
  const second = part("fan-2");
  expect(edit(current, add(second)).build.items).toEqual([
    ...current.items,
    second,
  ]);
  expect(edit(current, add(part("liquid")))).toMatchObject({
    status: "confirmation",
    previous: cooler,
  });
  expect(edit(current, { type: "select", item: part("ssd-2") })).toMatchObject({
    status: "choose",
    targets: [disk, part("hdd")],
  });
  const swap = edit(current, {
    type: "replace",
    modelId: "hdd",
    item: part("ssd-2"),
  });
  if (swap.status !== "confirmation") throw Error("Alvo não selecionado");
  expect(swap.decide(current, "confirm").build.items).toEqual([
    cooler,
    fan,
    disk,
    part("ssd-2"),
  ]);
  expect(
    edit(current, { type: "replace", modelId: "cooler", item: second }).status,
  ).toBe("invalid");
  expect(
    edit(current, { type: "replace", modelId: "hdd", item: disk }).status,
  ).toBe("invalid");
});

it("apresenta impactos conhecidos e não presume compatibilidade sem evidência", () => {
  expect(edit(base, add(cpu))).toMatchObject({
    impact: { compatibility: "unknown" },
  });
  const impact = {
    compatibility: "conflict",
    conflicts: ["Soquete diferente"],
    differenceCents: 5000,
    totalCents: 452000,
    overBudgetCents: 2000,
  } as const;
  const evaluate = createBuildEditor({
    ...context,
    assess: (_before, after) => {
      expect(after.items).toEqual([disk, cpu]);
      return impact;
    },
  });
  const pending = evaluate(selected, add(cpu));
  if (pending.status !== "confirmation")
    throw Error("Conflito sem confirmação");
  expect(pending).toMatchObject({
    impact,
    build: selected,
    compositionChanged: true,
  });
  expect(pending.decide(selected, "cancel").build).toEqual(selected);
  expect(pending.decide(selected, "confirm").build.items).toEqual([disk, cpu]);
});

it("não sobrescreve uma edição divergente mesmo com a mesma revisão", () => {
  const removed = edit(mixed, { type: "remove", modelId: "ssd" });
  if (removed.status !== "applied") throw Error("Remoção recusada");
  const divergent = { ...removed.build, items: [fan] };
  expect(removed.undo(divergent)).toEqual({
    status: "stale",
    build: divergent,
  });
});

it("não ocupa uma segunda posição exclusiva quando faltam dados sobre a peça atual", () => {
  const unknown = createBuildEditor({
    ...context,
    modelFor: (id) => (id === "cpu" ? undefined : context.modelFor(id)),
  });
  const current = { ...base, items: [cpu] };
  expect(unknown(current, add(cpu2))).toMatchObject({
    status: "invalid",
    build: current,
  });
  expect(unknown(current, { type: "remove", modelId: "cpu" }).status).toBe(
    "applied",
  );
});

it("rejeita operações inválidas sem alterar escolhas", () => {
  for (const command of [
    { type: "quantity", modelId: "ssd", quantity: 0 },
    { type: "offer", modelId: "ssd", offerId: " " },
    { type: "remove", modelId: "missing" },
    { type: "quantity", modelId: "ssd", quantity: 1.5 },
  ] as const)
    expect(edit(mixed, command)).toEqual({ status: "invalid", build: mixed });
  expect(
    edit(mixed, { type: "quantity", modelId: "ssd", quantity: 1 }),
  ).toEqual({ status: "unchanged", build: mixed });
});

const seed = 113;
it(
  "preserva os demais itens e permite reverter sequências com semente " + seed,
  () => {
    for (let example = 0; example < 32; example++) {
      const steps = createHash("sha256")
        .update([seed, example].join("/"))
        .digest();
      let current = { ...base, items: [disk, mouse, cpu] };
      for (const [step, byte] of steps.entries()) {
        const modelId = "ssd";
        const present = current.items.find((item) => item.modelId === modelId);
        const commands = [
          add(disk),
          { type: "quantity", modelId, quantity: 1 + (byte % 4) },
          {
            type: "mode",
            modelId,
            mode: present?.mode === "reuse" ? "buy" : "reuse",
          },
          { type: "remove", modelId },
          add(cpu2),
        ] as const;
        const command = commands[byte % commands.length] ?? add(disk);
        const trace = JSON.stringify({ seed, example, step, command });
        const result = edit(current, command);
        if (command.type === "add" && command.item === cpu2) {
          if (result.status !== "confirmation") throw Error(trace);
          expect(result.decide(current, "cancel").build, trace).toEqual(
            current,
          );
          continue;
        }
        if (!present && command.type !== "add") {
          expect(result.status, trace).toBe("invalid");
          continue;
        }
        if (present && command.type === "add") {
          expect(result.status, trace).toBe("existing");
          expect(result.build, trace).toEqual(current);
          continue;
        }
        if (
          command.type === "quantity" &&
          command.quantity === present?.quantity
        ) {
          expect(result.status, trace).toBe("unchanged");
          continue;
        }
        if (result.status !== "applied") throw Error(trace);
        expect(
          result.build.items.filter((item) => item.modelId !== modelId),
          trace,
        ).toEqual([mouse, cpu]);
        expect(result.build.editRevision, trace).toBe(current.editRevision + 1);
        const restored = result.undo(result.build).build;
        expect(restored, trace).toEqual({
          ...current,
          editRevision: current.editRevision + 2,
          updatedAt: clock().toISOString(),
        });
        current = byte < 64 ? restored : result.build;
      }
    }
  },
);

it("não altera o que foi avaliado se a prévia for modificada pelo consumidor", () => {
  const start = { ...base, items: [cpu] };
  const pending = edit(start, add(cpu2));
  if (pending.status !== "confirmation" || !pending.proposed)
    throw Error("Faltou comparação");
  pending.proposed.quantity = 2;
  expect(pending.decide(start, "confirm").build.items).toEqual([cpu2]);
});

it("não grava uma revisão que ultrapasse o limite seguro", () => {
  const current = { ...selected, editRevision: Number.MAX_SAFE_INTEGER };
  expect(edit(current, { type: "remove", modelId: "ssd" })).toEqual({
    status: "invalid",
    build: current,
  });
});

it.each(["peripheral", "accessory"] as const)(
  "não admite CPU declarada como %s para contornar uma troca",
  (kind) => {
    const current = { ...base, items: [cpu] };
    expect(edit(current, add({ ...cpu2, kind }))).toEqual({
      status: "invalid",
      build: current,
    });
  },
);

it("rejeita periférico apresentado como peça interna", () => {
  expect(edit(base, add({ ...mouse, kind: "component" }))).toEqual({
    status: "invalid",
    build: base,
  });
});
it("altera e retira o teto sem trocar as peças e permite desfazer", () => {
  const result = edit(selected, { type: "budget", budgetCents: 200000 });
  if (result.status !== "applied") throw Error(result.status);
  expect(result.compositionChanged).toBe(false);
  expect(result.build).toMatchObject({
    ...selected,
    budgetCents: 200000,
    editRevision: 6,
  });
  expect(result.undo(result.build).build.budgetCents).toBe(450000);
  expect(
    edit(result.build, { type: "budget" }).build.budgetCents,
  ).toBeUndefined();
  expect(edit(selected, { type: "budget", budgetCents: 450000 }).status).toBe(
    "unchanged",
  );
  expect(edit(selected, { type: "budget", budgetCents: 0 }).status).toBe(
    "invalid",
  );
});
const recommendation = {
  type: "restore",
  origin: { id: "torre-a", revision: 3 },
} as const;
it("confirma a origem exata, substitui até as ventoinhas e preserva os opcionais", () => {
  const cable = { ...mouse, kind: "accessory", modelId: "cabo" } as const;
  const initial = { ...base, items: [cpu, part("fan"), mouse, cable] };
  const pending = edit(initial, { ...recommendation, items: [cpu2] });
  if (pending.status !== "confirmation") throw Error(pending.status);
  expect(pending.operation).toBe("restore");
  expect(pending.proposedBuild.items).toEqual([cpu2, mouse, cable]);
  expect(pending.decide(initial, "cancel").build).toEqual(initial);
  const result = pending.decide(initial, "confirm");
  if (result.status !== "applied") throw Error(result.status);
  expect(result.build).toMatchObject({
    ...base,
    items: [cpu2, mouse, cable],
    editRevision: 6,
  });
  expect(result.undo(result.build).build.items).toEqual(initial.items);
  expect(
    edit({ ...base, origin: undefined }, { ...recommendation, items: [cpu2] })
      .status,
  ).toBe("invalid");
  expect(
    edit(base, {
      ...recommendation,
      origin: { id: "torre-a", revision: 4 },
      items: [cpu2],
    }).status,
  ).toBe("invalid");
  for (const items of [[], [cpu2, cpu2], [mouse], [cpu2, cpu]])
    expect(edit(base, { ...recommendation, items }).status).toBe("invalid");
});
it("permite conferir o impacto da quantidade antes de salvar na Bancada", () => {
  const preview = createBuildEditor({ ...context, confirmQuantity: true })(
    selected,
    { type: "quantity", modelId: "ssd", quantity: 2 },
  );
  expect(preview).toMatchObject({
    status: "confirmation",
    operation: "quantity",
    previous: { quantity: 1 },
    proposed: { quantity: 2 },
  });
});

it("não restaura uma torre por cima de um PC com o mesmo ID e revisão", () => {
  const origin = { ...recommendation.origin, kind: "desktop" } as const;
  const desktop = { ...base, origin, items: [cpu, mouse] };
  expect(edit(desktop, { ...recommendation, items: [cpu2] }).status).toBe(
    "invalid",
  );
  const pending = edit(desktop, { ...recommendation, origin, items: [cpu2] });
  if (pending.status !== "confirmation") throw Error(pending.status);
  expect(pending.proposedBuild).toMatchObject({ origin, items: [cpu2, mouse] });
});

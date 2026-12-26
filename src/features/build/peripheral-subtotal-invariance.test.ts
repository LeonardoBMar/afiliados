import { expect, it } from "vitest";
import { recordsForModels } from "@/features/catalog/slices";
import { pcAndPeripheralScenario } from "@/mocks/build";
import { catalogClock } from "@/mocks/catalog-clock";
import { createBuildEditor } from "./operations";
import { buildPosition } from "./position";
import { readBuildPrices } from "./pricing";
import type { Build, BuildItem } from "./schemas";
import type { CatalogSource } from "@/features/catalog/read";

function assembleInOrder(
  models: ReturnType<typeof pcAndPeripheralScenario>["slice"]["models"],
  budgetCents: number,
  sequence: readonly BuildItem[],
) {
  const byId = new Map(models.map((model) => [model.id, model]));
  const edit = createBuildEditor({
    clock: catalogClock,
    modelFor(id) {
      const model = byId.get(id);
      if (!model) return undefined;
      return buildPosition(
        model.kind,
        "role" in model ? model.role : undefined,
      );
    },
  });
  let current: Build = {
    formatVersion: 1,
    editRevision: 0,
    budgetCents,
    items: [],
  };
  for (const item of sequence) {
    const result = edit(current, { type: "add", item });
    if (result.status !== "applied")
      throw new Error(`Falha ao incluir ${item.modelId}: ${result.status}`);
    current = result.build;
  }
  return current;
}

function totalsOf(result: Awaited<ReturnType<typeof readBuildPrices>>) {
  if (result.status !== "available")
    throw new Error(`Leitura indisponível: ${result.status}`);
  return {
    pc: result.pc,
    peripherals: result.peripherals,
    accessories: result.accessories,
    combined: result.combined,
    balanceCents: result.balanceCents,
  };
}

function createSliceSource(
  slice: ReturnType<typeof pcAndPeripheralScenario>["slice"],
) {
  return {
    clock: catalogClock,
    load: async (request?: Parameters<CatalogSource["load"]>[0]) => {
      if (request?.kind !== "models") return slice;
      return recordsForModels(slice, new Set(request.modelIds));
    },
  };
}

it("mantém subtotais e saldo do PC invariantes ao inverter a ordem de inclusão entre PC e periféricos", async () => {
  const { budgetCents, pcItems, peripheral, slice } = pcAndPeripheralScenario();
  const source = createSliceSource(slice);

  const onlyPeripheral = assembleInOrder(slice.models, budgetCents, [
    peripheral,
  ]);
  expect(totalsOf(await readBuildPrices(source, onlyPeripheral))).toEqual({
    pc: { status: "empty", knownCents: 0, pending: 0 },
    peripherals: { status: "total", knownCents: 85_000, pending: 0 },
    accessories: { status: "empty", knownCents: 0, pending: 0 },
    combined: { status: "total", knownCents: 85_000, pending: 0 },
    balanceCents: 450_000,
  });

  const pcFirst = assembleInOrder(slice.models, budgetCents, [
    ...pcItems,
    peripheral,
  ]);
  const peripheralFirst = assembleInOrder(slice.models, budgetCents, [
    peripheral,
    ...pcItems,
  ]);
  const interleaved = assembleInOrder(slice.models, budgetCents, [
    ...pcItems.slice(0, 3),
    peripheral,
    ...pcItems.slice(3),
  ]);

  expect(pcFirst.items.at(-1)?.modelId).toBe(peripheral.modelId);
  expect(peripheralFirst.items[0]?.modelId).toBe(peripheral.modelId);
  expect(interleaved.items[3]?.modelId).toBe(peripheral.modelId);

  const baseline = totalsOf(await readBuildPrices(source, pcFirst));
  const reversed = totalsOf(await readBuildPrices(source, peripheralFirst));
  const mixed = totalsOf(await readBuildPrices(source, interleaved));

  expect(baseline).toEqual({
    pc: { status: "total", knownCents: 442_000, pending: 0 },
    peripherals: { status: "total", knownCents: 85_000, pending: 0 },
    accessories: { status: "empty", knownCents: 0, pending: 0 },
    combined: { status: "total", knownCents: 527_000, pending: 0 },
    balanceCents: 8000,
  });
  expect(reversed).toEqual(baseline);
  expect(mixed).toEqual(baseline);

  const permutedSource = createSliceSource({
    ...slice,
    models: [...slice.models].reverse(),
    offers: [...slice.offers].reverse(),
  });
  expect(
    totalsOf(await readBuildPrices(permutedSource, peripheralFirst)),
  ).toEqual(baseline);
});

import { z } from "zod";
import { hasUniqueValues } from "@/lib/unique-values";
import { compareId } from "./availability";
import { summarizeCompatibility } from "./compatibility-report";
import { evaluateComposition, inclusionSchema } from "./composition";
import { checkCpuSupport, cpuSelectionSchema } from "./cpu-support";
import { checkMemorySlotCompatibility } from "./memory-slot-compatibility";
import { checkMemorySupport } from "./memory-support";
import { checkPhysicalFit } from "./physical-fit";
import { physicalSelectionSchema } from "./physical-fit-input";
import {
  checkPowerCompatibility,
  powerSelectionSchema,
} from "./power-compatibility";
import { powerInventorySchema } from "./power-connectors";
import { catalogSchema } from "./schemas";
import { checkSocketCompatibility } from "./socket-compatibility";
import { unitQuantity } from "./specifications";
import { checkStorageCompatibility } from "./storage-compatibility";
import type { OccurrenceInput } from "./compatibility-report";

const mount = physicalSelectionSchema.shape.fans
  .unwrap()
  .element.omit({ model: true });
const powerItem = powerSelectionSchema.shape.items.element;
const item = powerItem
  .extend({
    model: catalogSchema.shape.models.element,
    mounts: z.array(mount).optional(),
    inventory: powerInventorySchema.optional(),
  })
  .refine(({ model, quantity, mounts, inventory }) => {
    if (inventory && model.role !== "powerSupply") return false;
    if (model.role === "cooling" && model.subcategory === "fan")
      return (mounts?.length ?? 0) <= unitQuantity(quantity, model.unitsPerKit);
    return (
      !mounts &&
      (quantity === 1 || model.role === "memory" || model.role === "storage")
    );
  });
const selection = z.strictObject({
  items: z
    .array(item)
    .refine((rows) => hasUniqueValues(rows.map((row) => row.model.id))),
  inclusions: inclusionSchema.optional(),
  support: cpuSelectionSchema.shape.support,
  ownedBoard: cpuSelectionSchema.shape.ownedBoard,
  position: physicalSelectionSchema.shape.position,
  scenario: powerSelectionSchema.shape.scenario.default({
    id: "unspecified",
    load: "unspecified",
    methodology: { state: "unverified" },
  }),
  sizing: powerSelectionSchema.shape.sizing,
  accessories: z
    .array(powerItem.refine((row) => row.model.role === "accessory"))
    .default([]),
});
type Selection = z.infer<typeof selection>;
type Composition = ReturnType<typeof evaluateComposition>;

function evaluateSpace(
  { items, position }: Selection,
  composition: Composition,
) {
  const parts = [];
  const fans = [];
  const unresolved: string[] = [];
  for (const { model, mounts = [], quantity } of items) {
    if (model.role === "storage") continue;
    if (model.role !== "cooling" || model.subcategory !== "fan") {
      parts.push(model);
      continue;
    }
    fans.push(...mounts.map((entry) => ({ ...entry, model })));
    if (mounts.length !== unitQuantity(quantity, model.unitsPerKit))
      unresolved.push(model.id);
  }
  const fit = checkPhysicalFit({ parts, position, fans });
  const checks = fit.checks
    .filter((check) => {
      if (
        composition.integratedGraphics &&
        check.requirement.startsWith("gpu-")
      )
        return false;
      if (
        composition.includedCooling &&
        check.requirement === "thermal-support"
      )
        return false;
      return true;
    })
    .map((check) => {
      if (
        !unresolved.length ||
        check.requirement !== "gpu-length" ||
        check.status !== "satisfied"
      )
        return check;
      return {
        ...check,
        status: "unverified" as const,
        reason: "unknown-fan-layout",
        action: "verify-fan-positions",
        modelIds: [...check.modelIds, ...unresolved],
      };
    });
  return {
    ...fit,
    checks,
    unresolved,
    alternative: unresolved.length ? undefined : fit.alternative,
  };
}

function memoryOccurrences(
  memory: ReturnType<typeof checkMemorySupport>,
  ids: string[],
): OccurrenceInput[] {
  const { ruleId, version } = memory;
  const limits = memory.checks.flatMap((check) =>
    check.reasons.map((reason) => ({
      ruleId,
      version,
      requirement: `${check.requirement}-${reason}`,
      reason,
      action: check.action,
      status: check.status,
      modelIds: [
        check.modelId,
        ...(("affected" in check && check.affected?.[reason]) || ids),
      ],
      partial: check.status === "conflict" && check.unverified.length > 0,
    })),
  );
  return [
    ...limits,
    ...memory.warnings.map((warning) => ({
      ruleId,
      version,
      ...warning,
      requirement: warning.reason,
      modelIds: [
        "modelId" in warning ? warning.modelId : undefined,
        ...("modelIds" in warning ? warning.modelIds : ids),
      ],
    })),
  ];
}

function physicalOccurrences(
  fit: ReturnType<typeof evaluateSpace>,
): OccurrenceInput[] {
  const { ruleId, version } = fit;
  return [
    ...fit.checks.map((check) => ({
      ruleId,
      version,
      ...check,
      ...("fanPosition" in check ? { position: check.fanPosition } : {}),
    })),
    ...fit.unresolved.map((id) => ({
      ruleId,
      version,
      requirement: "fan-placement",
      modelIds: [id],
      status: "unverified" as const,
      reason: "unknown-fan-layout",
      action: "verify-fan-positions",
    })),
  ];
}

function storageModels(storage: ReturnType<typeof checkStorageCompatibility>) {
  const bays = "resource" in storage && storage.resource === "bay";
  const drives = storage.power.filter(
    (row) => !bays || row.via === "sata-power",
  );
  const ids =
    "modelId" in storage && storage.modelId
      ? [storage.modelId]
      : drives.map((row) => row.modelId);
  return [
    ...ids,
    bays ? undefined : storage.motherboard?.id,
    bays ||
    (storage.status === "satisfied" &&
      drives.some((row) => row.via === "sata-power"))
      ? storage.case?.id
      : undefined,
  ];
}

export function evaluateBuildCompatibility(input: unknown) {
  const parsed = selection.parse(input);
  const { items, support, ownedBoard, scenario, sizing, accessories } = parsed;
  items.sort((a, b) => compareId(a.model.id, b.model.id));
  const models = items.map((row) => row.model);
  const composition = evaluateComposition(models, parsed.inclusions);
  const cpu = models.find((model) => model.role === "cpu");
  const motherboard = models.find((model) => model.role === "motherboard");
  const box = models.find((model) => model.role === "case");
  const supply = items.find((row) => row.model.role === "powerSupply");
  const modules = items.filter((row) => row.model.role === "memory");
  const drives = items
    .filter((row) => row.model.role === "storage")
    .map(({ model, quantity }) => ({ model, quantity }));
  const socket = checkSocketCompatibility({ cpu, motherboard });
  const cpuSupport = checkCpuSupport({ cpu, motherboard, support, ownedBoard });
  const slots = checkMemorySlotCompatibility({ motherboard, memory: modules });
  const memory = checkMemorySupport({ cpu, motherboard, memory: modules });
  const physical = evaluateSpace(parsed, composition);
  const storage = checkStorageCompatibility({
    motherboard,
    case: box,
    storage: drives,
  });
  const power = checkPowerCompatibility({
    scenario,
    sizing,
    supply: supply && { ...supply.model, inventory: supply.inventory },
    items: [...items.filter((row) => row !== supply), ...accessories],
  });
  const pair = [cpu?.id, motherboard?.id];
  const memoryIds = modules.map((row) => row.model.id);
  const report = summarizeCompatibility(
    [...items, ...accessories].map((row) => row.model.id),
    [
      { ...socket, modelIds: pair },
      { ...cpuSupport, modelIds: pair },
      { ...slots, modelIds: [motherboard?.id, ...memoryIds] },
      ...memoryOccurrences(memory, memoryIds),
      ...physicalOccurrences(physical),
      { ...storage, modelIds: storageModels(storage) },
      ...[
        { ...power.capacity, partial: power.demand.coverage !== "complete" },
        ...power.connections,
      ].map((check) => ({
        ruleId: power.ruleId,
        version: power.version,
        ...check,
      })),
    ],
  );
  return {
    composition,
    ...report,
    evidence: { socket, cpuSupport, slots, memory, physical, storage, power },
  };
}

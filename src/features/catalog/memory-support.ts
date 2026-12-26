import { z } from "zod";
import {
  memoryOccupancy,
  memorySelectionSchema,
} from "./memory-slot-compatibility";
import { modelSchema } from "./schemas";
import { processorSpecsSchema } from "./specifications";
import type { memorySupportSchema } from "./specifications";

const selection = memorySelectionSchema
  .safeExtend({
    cpu: z
      .object({
        role: z.literal("cpu"),
        id: modelSchema.shape.id,
        technical: processorSpecsSchema
          .pick({ memorySupport: true })
          .strip()
          .optional()
          .catch(undefined),
      })
      .nullish(),
  })
  .refine(
    ({ cpu, motherboard, memory }) =>
      !cpu ||
      (cpu.id !== motherboard?.id &&
        memory.every((item) => item.model.id !== cpu.id)),
    "Identificador duplicado",
  );

type Facts = ReturnType<typeof memoryOccupancy>;
type Limits = z.infer<typeof memorySupportSchema>;
type Reason =
  | "generation"
  | "format"
  | "type"
  | "module-capacity"
  | "total-capacity"
  | "module-count";

function exceeds(value?: number, limit?: number) {
  if (value === undefined || limit === undefined) return;
  return value > limit;
}
function mismatches(value: string | undefined, allowed?: string[]) {
  if (!value || !allowed) return;
  return !allowed.some(
    (option) => option.toUpperCase() === value.toUpperCase(),
  );
}
function confirmed<T>(fact?: { value: T } | { state: string }) {
  if (fact && "value" in fact) return fact.value;
}

function exceedsTotal(
  facts: Facts,
  field: "capacityGb" | "slots",
  limit?: number,
) {
  const total = field === "capacityGb" ? facts.totalGb : facts.requiredSlots;
  if (total !== undefined) return exceeds(total, limit);
  const minimum = facts.memory.reduce(
    (sum, item) => sum + (item[field] ?? 0),
    0,
  );
  return exceeds(minimum, limit) || undefined;
}

function compareMemory(facts: Facts, limits: Limits) {
  const conflicts = new Set<Reason>();
  const unknown = new Set<Reason>();
  const conflicting: Record<string, string[]> = {};
  const missing: Record<string, string[]> = {};
  function record(
    reason: Reason,
    conflict: boolean | undefined,
    modelId?: string,
  ) {
    if (modelId && conflict !== false) {
      const group = conflict ? conflicting : missing;
      (group[reason] ??= []).push(modelId);
    }
    if (conflict === undefined) unknown.add(reason);
    else if (conflict) conflicts.add(reason);
  }
  record(
    "total-capacity",
    exceedsTotal(facts, "capacityGb", limits.maxCapacityGb),
  );
  record("module-count", exceedsTotal(facts, "slots", limits.maxModules));
  for (const { technical, modelId } of facts.memory) {
    record(
      "generation",
      mismatches(confirmed(technical?.generation), limits.generations),
      modelId,
    );
    record(
      "format",
      mismatches(confirmed(technical?.format), limits.formats),
      modelId,
    );
    record(
      "type",
      mismatches(confirmed(technical?.type), limits.types),
      modelId,
    );
    record(
      "module-capacity",
      exceeds(confirmed(technical?.moduleCapacity), limits.maxModuleGb),
      modelId,
    );
  }
  return {
    conflicts: [...conflicts],
    unknown: [...unknown],
    conflicting,
    missing,
  };
}

function evaluate(
  part:
    z.infer<typeof selection>["cpu"] | z.infer<typeof selection>["motherboard"],
  requirement: "board" | "controller",
  facts: Facts,
) {
  const limits = part?.technical?.memorySupport;
  const evidence = { requirement, modelId: part?.id, limits };
  if (!part || !facts.memory.length)
    return {
      ...evidence,
      status: "pending",
      reasons: ["missing-component"],
      action: "select-missing-components",
    } as const;
  const comparison = limits
    ? compareMemory(facts, limits)
    : {
        conflicts: [],
        unknown: ["insufficient-evidence"],
        conflicting: undefined,
        missing: undefined,
      };
  if (comparison.conflicts.length)
    return {
      ...evidence,
      affected: comparison.conflicting,
      status: "conflict",
      reasons: comparison.conflicts,
      unverified: comparison.unknown,
      action: "review-memory-selection",
    } as const;
  if (comparison.unknown.length)
    return {
      ...evidence,
      affected: comparison.missing,
      status: "unverified",
      reasons: comparison.unknown,
      action: "check-memory-specifications",
    } as const;
  return {
    ...evidence,
    status: "satisfied",
    reasons: ["within-limits"],
    action: "none",
  } as const;
}

function kitConfiguration(facts: Facts) {
  const rates = new Set<number>();
  const profiles = new Set<string>();
  const profileIds: string[] = [];
  const kitIds: string[] = [];
  const rateIds: string[] = [];
  let kits = 0;
  for (const item of facts.memory) {
    if (item.kitSource && item.unitsPerKit) {
      kits += item.quantity;
      kitIds.push(item.modelId);
    }
    const rate = confirmed(item.technical?.transferRate);
    if (rate) {
      rates.add(rate);
      rateIds.push(item.modelId);
    }
    const profile = confirmed(item.technical?.profile);
    if (profile === "XMP" || profile === "EXPO") {
      profiles.add(profile);
      profileIds.push(item.modelId);
    }
  }
  return { kits, rates, profiles, kitIds, rateIds, profileIds };
}

function memoryWarnings(facts: Facts, checks: ReturnType<typeof evaluate>[]) {
  const { kits, rates, profiles, kitIds, rateIds, profileIds } =
    kitConfiguration(facts);
  const warnings = [];
  if (kits > 1)
    warnings.push({
      status: "attention",
      reason: "mixed-kits",
      modelIds: kitIds,
      action: "check-matched-kit",
    } as const);
  if (rates.size > 1)
    warnings.push({
      status: "attention",
      reason: "mixed-transfer-rates",
      modelIds: rateIds,
      action: "check-common-rate",
    } as const);
  if (profiles.size)
    warnings.push({
      status: "attention",
      reason: "profile-unverified",
      modelIds: profileIds,
      action: "verify-profile",
      profiles: [...profiles],
    } as const);
  return [
    ...warnings,
    ...populationWarnings(checks, facts.requiredSlots, rates),
  ];
}

function populationWarnings(
  checks: ReturnType<typeof evaluate>[],
  slots: number | undefined,
  rates: Set<number>,
) {
  const warnings = [];
  for (const { limits, modelId } of checks) {
    const population = limits?.population;
    if (!population || slots === undefined || slots < population.fromModules)
      continue;
    if ([...rates].some((rate) => rate > population.maxRateMts))
      warnings.push({
        status: "attention",
        reason: "population-rate-limit",
        action: "check-population-table",
        modelId,
        source: limits.source,
        population,
      } as const);
  }
  return warnings;
}

export function checkMemorySupport(input: unknown) {
  const { cpu, motherboard, memory } = selection.parse(input);
  const facts = memoryOccupancy(memory);
  const checks = [
    evaluate(motherboard, "board", facts),
    evaluate(cpu, "controller", facts),
  ];
  return {
    ruleId: "memory-support",
    version: 1,
    ...facts,
    checks,
    warnings: memoryWarnings(facts, checks),
  } as const;
}

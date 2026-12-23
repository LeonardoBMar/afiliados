import { z } from "zod";
import { hasUniqueValues } from "@/lib/unique-values";
import { catalogItemSchema, modelSchema } from "./schemas";
import {
  memoryComposition,
  motherboardSpecsSchema,
  technicalSourceSchema,
} from "./specifications";

const modelId = modelSchema.shape.id;
const memoryModel = z.object({
  id: modelId,
  role: z.literal("memory"),
  unitsPerKit: modelSchema.shape.unitsPerKit,
  // undefined indica fonte omitida. null impede tratar uma fonte inválida como módulo avulso.
  kitSource: technicalSourceSchema.nullish().catch(null),
});
const memoryItem = z.object({
  model: memoryModel,
  quantity: catalogItemSchema.shape.quantity,
});
const memorySelection = z
  .strictObject({
    motherboard: z
      .object({
        id: modelId,
        role: z.literal("motherboard"),
        technical: z
          .object({ memorySlots: motherboardSpecsSchema.shape.memorySlots })
          .optional()
          .catch(undefined),
      })
      .nullish(),
    memory: z.array(memoryItem).default([]),
  })
  .refine(({ motherboard, memory }) => {
    const ids = memory.map(({ model }) => model.id);
    if (motherboard) ids.push(motherboard.id);
    return hasUniqueValues(ids);
  }, "Identificador duplicado");

function memoryEvidence({ model, quantity }: z.infer<typeof memoryItem>) {
  const { id: modelId, unitsPerKit, kitSource } = model;
  const hasEvidence =
    unitsPerKit === undefined ? kitSource === undefined : !!kitSource;
  return {
    modelId,
    quantity,
    unitsPerKit,
    kitSource: kitSource ?? undefined,
    slots: hasEvidence ? memoryComposition(model, quantity).slots : undefined,
  };
}

function countRequiredSlots(memory: ReturnType<typeof memoryEvidence>[]) {
  if (!memory.length) return;
  let total = 0;
  for (const { slots } of memory) {
    if (slots === undefined) return;
    total += slots;
  }
  return z.int().parse(total);
}

export function checkMemorySlotCompatibility(input: unknown) {
  const { motherboard, memory } = memorySelection.parse(input);
  const memoryEvidenceByModel = memory.map(memoryEvidence);
  const requiredSlots = countRequiredSlots(memoryEvidenceByModel);
  const memorySlots = motherboard?.technical?.memorySlots;
  const check = {
    ruleId: "motherboard-memory-slots",
    version: 1,
    requirement: "enough-physical-memory-slots",
    motherboard: motherboard
      ? { modelId: motherboard.id, memorySlots }
      : undefined,
    memory: memoryEvidenceByModel,
    requiredSlots,
  } as const;

  if (!motherboard || !memory.length) {
    return {
      ...check,
      status: "pending",
      reason: "missing-component",
      action: "select-missing-components",
    } as const;
  }
  if (
    requiredSlots === undefined ||
    !memorySlots ||
    !("value" in memorySlots)
  ) {
    return {
      ...check,
      status: "unverified",
      reason: "insufficient-evidence",
      action: "check-memory-slot-and-kit-specifications",
    } as const;
  }
  if (requiredSlots <= memorySlots.value) {
    return {
      ...check,
      status: "satisfied",
      reason: "enough-memory-slots",
      action: "none",
    } as const;
  }
  return {
    ...check,
    status: "conflict",
    reason: "insufficient-memory-slots",
    action: "reduce-memory-modules-or-change-motherboard",
  } as const;
}

import { z } from "zod";
import { hasUniqueValues } from "@/lib/unique-values";
import { catalogItemSchema, modelSchema } from "./schemas";
import {
  memoryComposition,
  memorySpecsSchema,
  motherboardSpecsSchema,
  technicalSourceSchema,
} from "./specifications";

const modelId = modelSchema.shape.id;
const facts = memorySpecsSchema.shape;
// Avalie cada evidência isoladamente. O cadastro completo continua estrito.
const moduleEvidence = z.object({
  generation: facts.generation.catch(undefined),
  format: facts.format.catch(undefined),
  type: facts.type.catch(undefined),
  profile: facts.profile.catch(undefined),
  transferRate: facts.transferRate.catch(undefined),
  moduleCapacity: facts.moduleCapacity.catch(undefined),
});
const memoryModel = z.object({
  id: modelId,
  role: z.literal("memory"),
  unitsPerKit: modelSchema.shape.unitsPerKit,
  technical: moduleEvidence.optional().catch(undefined),
  // undefined indica fonte omitida. null impede tratar uma fonte inválida como módulo avulso.
  kitSource: technicalSourceSchema.nullish().catch(null),
});
const memoryItem = z.object({
  model: memoryModel,
  quantity: catalogItemSchema.shape.quantity,
});
export const memorySelectionSchema = z
  .strictObject({
    motherboard: z
      .object({
        id: modelId,
        role: z.literal("motherboard"),
        technical: z
          .object({
            memorySlots:
              motherboardSpecsSchema.shape.memorySlots.catch(undefined),
            memorySupport:
              motherboardSpecsSchema.shape.memorySupport.catch(undefined),
          })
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
  const composition = hasEvidence
    ? memoryComposition(model, quantity)
    : undefined;
  return {
    modelId,
    quantity,
    unitsPerKit,
    kitSource: kitSource ?? undefined,
    slots: composition?.slots,
    capacityGb: composition?.capacityGb,
    technical: model.technical,
  };
}

function sumEvidence(
  memory: ReturnType<typeof memoryEvidence>[],
  field: "slots" | "capacityGb",
) {
  if (!memory.length) return;
  let total = 0;
  for (const item of memory) {
    const value = item[field];
    if (value === undefined) return;
    total += value;
  }
  return z.int().parse(total);
}

export function memoryOccupancy(
  memory: z.infer<typeof memorySelectionSchema>["memory"],
) {
  const memoryEvidenceByModel = memory.map(memoryEvidence);
  return {
    memory: memoryEvidenceByModel,
    requiredSlots: sumEvidence(memoryEvidenceByModel, "slots"),
    totalGb: sumEvidence(memoryEvidenceByModel, "capacityGb"),
  };
}

const slotSelectionSchema = memorySelectionSchema.safeExtend({
  memory: z
    .array(
      memoryItem.extend({
        model: memoryModel.omit({ technical: true }),
      }),
    )
    .default([]),
});

export function checkMemorySlotCompatibility(input: unknown) {
  const { motherboard, memory } = slotSelectionSchema.parse(input);
  const { memory: items, requiredSlots } = memoryOccupancy(memory);
  const memorySlots = motherboard?.technical?.memorySlots;
  const check = {
    ruleId: "motherboard-memory-slots",
    version: 1,
    requirement: "enough-physical-memory-slots",
    motherboard: motherboard
      ? { modelId: motherboard.id, memorySlots }
      : undefined,
    memory: items.map(
      ({ modelId, quantity, unitsPerKit, kitSource, slots }) => ({
        modelId,
        quantity,
        unitsPerKit,
        kitSource,
        slots,
      }),
    ),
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

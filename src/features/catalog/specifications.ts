import { z } from "zod";

export const technicalSourceSchema = z.strictObject({
  kind: z.enum(["manufacturer", "manual"]),
  reference: z.string().trim().min(1),
});

const unavailableFact = z.discriminatedUnion("state", [
  z.strictObject({
    state: z.enum(["absent", "not-applicable"]),
    source: technicalSourceSchema,
  }),
  z.strictObject({
    state: z.literal("unknown"),
    source: technicalSourceSchema.optional(),
  }),
]);

const textFact = z
  .strictObject({
    value: z.string().trim().min(1),
    source: technicalSourceSchema,
  })
  .or(unavailableFact);

export const processorSpecsSchema = z.strictObject({
  socket: textFact.optional(),
  cooler: z
    .strictObject({
      state: z.literal("present"),
      source: technicalSourceSchema,
    })
    .or(unavailableFact)
    .default({ state: "unknown" }),
});

const positiveInteger = z.int().positive();

function measurement<const Unit extends string>(
  unit: Unit,
  value = positiveInteger,
) {
  return z
    .strictObject({
      value,
      unit: z.literal(unit),
      source: technicalSourceSchema,
    })
    .or(unavailableFact);
}

export const motherboardSpecsSchema = z.strictObject({
  socket: textFact,
  memorySlots: measurement("slots", z.int().nonnegative()).optional(),
});
export const caseSpecsSchema = z.strictObject({ boardFormat: textFact });
export const storageSpecsSchema = z.strictObject({
  protocol: textFact.optional(),
});
export const powerSupplySpecsSchema = z.strictObject({
  power: measurement("W"),
});
export const graphicsSpecsSchema = z.strictObject({
  chipManufacturer: textFact.optional(),
  videoMemory: measurement("GB"),
});
export const coolingSpecsSchema = z.strictObject({
  fanDiameter: measurement("mm"),
});

export const memorySpecsSchema = z.strictObject({
  generation: textFact.optional(),
  moduleCapacity: measurement("GB").optional(),
  transferRate: measurement("MT/s").optional(),
});

export function memoryComposition(
  model: {
    role: "memory";
    unitsPerKit?: number;
    technical?: z.infer<typeof memorySpecsSchema>;
  },
  quantity: number,
) {
  const slots = positiveInteger.parse(
    positiveInteger.parse(quantity) * (model.unitsPerKit ?? 1),
  );
  const capacity = model.technical?.moduleCapacity;
  return {
    slots,
    capacityGb:
      capacity && "value" in capacity
        ? positiveInteger.parse(slots * capacity.value)
        : undefined,
  };
}

export function formatTechnicalValue(
  value?: { value: string | number; unit?: string } | { state: string },
) {
  if (value && "value" in value)
    return [value.value, value.unit].filter(Boolean).join(" ");
}

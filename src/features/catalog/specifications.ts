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

const positiveInteger = z.int().positive();
const supportedValues = z.array(z.string().trim().min(1)).min(1);
export const memorySupportSchema = z.strictObject({
  generations: supportedValues.optional(),
  formats: supportedValues.optional(),
  types: supportedValues.optional(),
  maxCapacityGb: positiveInteger.optional(),
  maxModuleGb: positiveInteger.optional(),
  maxModules: positiveInteger.optional(),
  population: z
    .strictObject({ fromModules: positiveInteger, maxRateMts: positiveInteger })
    .optional(),
  source: technicalSourceSchema,
});

export const processorSpecsSchema = z.strictObject({
  memorySupport: memorySupportSchema.optional(),
  socket: textFact.optional(),
  cooler: z
    .strictObject({
      state: z.literal("present"),
      source: technicalSourceSchema,
    })
    .or(unavailableFact)
    .default({ state: "unknown" }),
});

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
  memorySupport: memorySupportSchema.optional(),
  socket: textFact,
  chipset: textFact.optional(),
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
  profile: z
    .strictObject({
      value: z.enum(["JEDEC", "XMP", "EXPO"]),
      label: z.string().trim().min(1).optional(),
      source: technicalSourceSchema,
    })
    .or(unavailableFact)
    .optional(),
  format: textFact.optional(),
  type: textFact.optional(),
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

import { z } from "zod";

export const technicalSource = z.strictObject({
  kind: z.enum(["manufacturer", "manual"]),
  reference: z.string().trim().min(1),
});

const unavailableFact = z.discriminatedUnion("state", [
  z.strictObject({
    state: z.enum(["absent", "not-applicable"]),
    source: technicalSource,
  }),
  z.strictObject({
    state: z.literal("unknown"),
    source: technicalSource.optional(),
  }),
]);

const textFact = z
  .strictObject({ value: z.string().trim().min(1), source: technicalSource })
  .or(unavailableFact);

export const processorSpecs = z.strictObject({
  socket: textFact.optional(),
  cooler: z
    .strictObject({ state: z.literal("present"), source: technicalSource })
    .or(unavailableFact)
    .default({ state: "unknown" }),
});

function measurement<const Unit extends string>(
  unit: Unit,
  value = z.int().positive(),
) {
  return z
    .strictObject({
      value,
      unit: z.literal(unit),
      source: technicalSource,
    })
    .or(unavailableFact);
}

export const motherboardSpecs = z.strictObject({
  socket: textFact,
  memorySlots: measurement("slots", z.int().nonnegative()).optional(),
});
export const caseSpecs = z.strictObject({ boardFormat: textFact });
export const storageSpecs = z.strictObject({ protocol: textFact.optional() });
export const powerSupplySpecs = z.strictObject({ power: measurement("W") });
export const graphicsSpecs = z.strictObject({ videoMemory: measurement("GB") });
export const coolingSpecs = z.strictObject({ fanDiameter: measurement("mm") });

export const memorySpecs = z.strictObject({
  moduleCapacity: measurement("GB").optional(),
  transferRate: measurement("MT/s").optional(),
});

const positiveInteger = z.int().positive();
export function memoryComposition(
  model: {
    role: "memory";
    unitsPerKit?: number;
    technical?: z.infer<typeof memorySpecs>;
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

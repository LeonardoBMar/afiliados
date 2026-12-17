import { z } from "zod";

const source = z.strictObject({
  kind: z.enum(["manufacturer", "manual"]),
  reference: z.string().trim().min(1),
});

const inclusion = z.discriminatedUnion("state", [
  z.strictObject({
    state: z.enum(["present", "absent", "not-applicable"]),
    source,
  }),
  z.strictObject({ state: z.literal("unknown"), source: source.optional() }),
]);

export const processorSpecs = z.strictObject({
  cooler: inclusion.default({ state: "unknown" }),
});

function measurement<const Unit extends string>(unit: Unit) {
  return z.strictObject({
    value: z.int().positive(),
    unit: z.literal(unit),
    source,
  });
}

const textFact = z.strictObject({ value: z.string().trim().min(1), source });
export const motherboardSpecs = z.strictObject({ socket: textFact });
export const caseSpecs = z.strictObject({ boardFormat: textFact });
export const storageSpecs = z.strictObject({ protocol: textFact });
export const powerSupplySpecs = z.strictObject({ power: measurement("W") });
export const graphicsSpecs = z.strictObject({ videoMemory: measurement("GB") });
export const coolingSpecs = z.strictObject({ fanDiameter: measurement("mm") });

export const memorySpecs = z.strictObject({
  moduleCapacity: measurement("GB"),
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
  const moduleGb = model.technical?.moduleCapacity.value;
  return {
    slots,
    capacityGb:
      moduleGb === undefined
        ? undefined
        : positiveInteger.parse(slots * moduleGb),
  };
}

import { z } from "zod";
import { hasUniqueValues } from "@/lib/unique-values";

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
  value: z.ZodNumber = positiveInteger,
) {
  return z
    .strictObject({
      value,
      unit: z.literal(unit),
      source: technicalSourceSchema,
    })
    .or(unavailableFact);
}

const mm = z.number().positive().finite().optional();
const clearance = z.number().nonnegative().finite().optional();
const physical = z.strictObject({ source: technicalSourceSchema });
const formatted = physical.extend({
  format: z.string().trim().min(1).optional(),
});

export const motherboardSpecsSchema = z.strictObject({
  fit: formatted
    .extend({
      widthMm: mm,
      mount: z.string().trim().min(1).optional(),
      coolerClearanceMm: clearance,
      headers: z.array(z.string().trim().min(1)).optional(),
    })
    .optional(),
  memorySupport: memorySupportSchema.optional(),
  socket: textFact,
  chipset: textFact.optional(),
  memorySlots: measurement("slots", z.int().nonnegative()).optional(),
});
export const caseSpecsSchema = z.strictObject({
  boardFormat: textFact,
  fit: physical
    .extend({
      boardFormats: supportedValues.optional(),
      boardWidthMm: mm,
      supplyFormats: supportedValues.optional(),
      supplyLengthMm: mm,
      bayIntrusionMm: clearance,
      gpuLengthMm: mm,
      fanIntrusionMm: clearance,
      controllerHeaders: z.array(z.string().trim().min(1)).optional(),
      fanPositions: z
        .array(
          z.strictObject({
            position: z.string().trim().min(1),
            diametersMm: z.array(positiveInteger).optional(),
            depthMm: mm,
            gpuFreeDepthMm: clearance.nullable(),
            blockedRadiators: z.array(z.string().trim().min(1)).optional(),
          }),
        )
        .refine((items) =>
          hasUniqueValues(items.map((item) => item.position.toUpperCase())),
        )
        .optional(),
      gpuHeightMm: mm,
      gpuThicknessMm: mm,
      gpuSlots: positiveInteger.optional(),
      connectorClearanceMm: clearance,
      coolerHeightMm: mm,
      positions: z
        .array(
          z.strictObject({
            position: z.string().trim().min(1),
            lengthMm: mm,
            widthMm: mm,
            depthMm: mm,
            gpuFreeDepthMm: clearance.nullable(),
          }),
        )
        .refine((items) =>
          hasUniqueValues(items.map((item) => item.position.toUpperCase())),
        )
        .optional(),
    })
    .optional(),
});
export const storageSpecsSchema = z.strictObject({
  protocol: textFact.optional(),
});
export const powerSupplySpecsSchema = z.strictObject({
  fit: formatted.extend({ lengthMm: mm }).optional(),
  power: measurement("W"),
});
export const graphicsSpecsSchema = z.strictObject({
  fit: physical
    .extend({
      lengthMm: mm,
      heightMm: mm,
      thicknessMm: mm,
      slots: positiveInteger.optional(),
      connectorClearanceMm: clearance,
    })
    .optional(),
  chipManufacturer: textFact.optional(),
  videoMemory: measurement("GB"),
});
export const coolingSpecsSchema = z.strictObject({
  fit: physical
    .extend({
      sockets: supportedValues.optional(),
      mounts: supportedValues.optional(),
      heightMm: mm,
      overhangMm: clearance,
      ramClearanceMm: clearance,
      fanHeader: z.string().trim().min(1).optional(),
      pumpHeader: z.string().trim().min(1).optional(),
      radiatorLengthMm: mm,
      radiatorWidthMm: mm,
      radiatorThicknessMm: mm,
      fanThicknessMm: mm,
      lightingHeader: z.string().trim().min(1).optional(),
      thermal: z
        .array(
          z.strictObject({
            cpuId: z.string().trim().min(1),
            adequate: z.boolean(),
            source: technicalSourceSchema,
          }),
        )
        .optional(),
    })
    .optional(),
  fanDiameter: measurement("mm"),
});

export const memorySpecsSchema = z.strictObject({
  height: measurement("mm", z.number().positive()).optional(),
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

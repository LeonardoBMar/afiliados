import { z } from "zod";
import { hasUniqueValues } from "@/lib/unique-values";

export const technicalSourceSchema = z.strictObject({
  kind: z.enum(["manufacturer", "manual"]),
  reference: z.string().trim().min(1),
});

// Preserve a diferença entre fonte omitida e evidência inválida.
export const kitSourceEvidenceSchema = technicalSourceSchema
  .nullish()
  .catch(null);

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

const presenceFact = z
  .strictObject({
    state: z.literal("present"),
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
  cooler: presenceFact.default({ state: "unknown" }),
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

const storageId = z.string().trim().min(1);
const bayFormat = z.enum(["2.5", "3.5"]);
const moduleFormat = z.string().regex(/^M\.2 \d{4,5}$/);
const storageMode = z.strictObject({
  disables: z.array(storageId).optional(),
  protocol: storageId,
  interface: storageId,
});
const port = z.strictObject({
  id: storageId,
  kind: z.enum(["sata", "m2"]),
  formats: z.array(moduleFormat).optional(),
  modes: z
    .array(storageMode)
    .refine((modes) =>
      hasUniqueValues(
        modes.map((mode) =>
          JSON.stringify([
            mode.protocol.toUpperCase(),
            mode.interface.toUpperCase(),
          ]),
        ),
      ),
    )
    .optional(),
  disabled: z.boolean().optional(),
  disables: z.array(storageId).optional(),
});
const storagePorts = z
  .strictObject({
    source: technicalSourceSchema,
    ports: z.array(port),
  })
  .refine(({ ports }) => {
    const ids = new Set(ports.map((item) => item.id));
    return (
      ids.size === ports.length &&
      ports.every((item) =>
        [
          ...(item.disables ?? []),
          ...(item.modes ?? []).flatMap((mode) => mode.disables ?? []),
        ].every((id) => id !== item.id && ids.has(id)),
      )
    );
  }, "Porta duplicada ou referência de compartilhamento inválida");
const storageBays = z
  .strictObject({
    source: technicalSourceSchema,
    bays: z.array(
      z.strictObject({
        id: storageId,
        formats: z.array(bayFormat).optional(),
        disabled: z.boolean().optional(),
      }),
    ),
  })
  .refine(
    ({ bays }) => hasUniqueValues(bays.map((item) => item.id)),
    "Baia duplicada",
  );

export const motherboardSpecsSchema = z.strictObject({
  storagePorts: storagePorts.optional(),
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
  storageBays: storageBays.optional(),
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
  connection: z
    .strictObject({
      format: bayFormat.or(moduleFormat),
      interface: storageId.optional(),
      source: technicalSourceSchema,
    })
    .optional(),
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

export const mouseSpecsSchema = z.strictObject({
  sensor: textFact.optional(),
  shape: textFact.optional(),
  length: measurement("mm", z.number().positive()).optional(),
  width: measurement("mm", z.number().positive()).optional(),
  height: measurement("mm", z.number().positive()).optional(),
  battery: measurement("h").optional(),
  weight: measurement("g").optional(),
  connection: textFact.optional(),
  pollingRate: measurement("Hz").optional(),
});

export const headsetSpecsSchema = z.strictObject({
  drivers: textFact.optional(),
  connection: textFact.optional(),
  weight: measurement("g").optional(),
  microphone: textFact.optional(),
  battery: measurement("h").optional(),
});

export const monitorSpecsSchema = z.strictObject({
  ports: textFact.optional(),
  adjustments: textFact.optional(),
  diagonal: measurement("polegadas", z.number().positive().finite()).optional(),
  resolution: textFact.optional(),
  panel: textFact.optional(),
  refreshRate: measurement("Hz").optional(),
  sync: textFact.optional(),
});

export const keyboardSpecsSchema = z.strictObject({
  technology: textFact.optional(),
  pollingRate: measurement("Hz").optional(),
  layout: textFact.optional(),
  switchType: textFact.optional(),
  size: textFact.optional(),
  connection: textFact.optional(),
  rapidTrigger: presenceFact.optional(),
});

export function hasUnitQuantityEvidence(model: {
  unitsPerKit?: number;
  kitSource?: z.infer<typeof kitSourceEvidenceSchema>;
}) {
  return model.unitsPerKit === undefined
    ? model.kitSource === undefined
    : !!model.kitSource;
}

export function unitQuantity(quantity: number, unitsPerKit = 1) {
  return positiveInteger.parse(
    positiveInteger.parse(quantity) * positiveInteger.parse(unitsPerKit),
  );
}

export function memoryComposition(
  model: {
    role: "memory";
    unitsPerKit?: number;
    technical?: z.infer<typeof memorySpecsSchema>;
  },
  quantity: number,
) {
  const slots = unitQuantity(quantity, model.unitsPerKit);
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

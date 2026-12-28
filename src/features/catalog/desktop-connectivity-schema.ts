import { z } from "zod";
import { catalogItemSchema, modelSchema } from "./schemas";
import { technicalSourceSchema } from "./specifications";

const text = modelSchema.shape.id;
const positive = catalogItemSchema.shape.quantity;

function documented<T extends z.ZodRawShape>(shape: T) {
  return z
    .discriminatedUnion("state", [
      z.strictObject({
        state: z.literal("present"),
        source: technicalSourceSchema,
        ...shape,
      }),
      z.strictObject({
        state: z.literal("absent"),
        source: technicalSourceSchema,
      }),
      z.strictObject({
        state: z.literal("unknown"),
        source: technicalSourceSchema.optional(),
      }),
    ])
    .optional()
    .catch(undefined);
}

const wireless = documented({ standard: text.optional() });
const ethernet = documented({
  speed: z
    .strictObject({ value: positive, unit: z.literal("Mbps") })
    .optional(),
});

const desktopExternalPortKindSchema = z.enum([
  "usb-a",
  "usb-c",
  "hdmi",
  "displayport",
  "dvi",
  "vga",
  "rj45",
  "audio-3.5mm",
  "optical-spdif",
  "ps2",
  "thunderbolt",
]);

const desktopExternalPortLocationSchema = z.enum([
  "front",
  "rear",
  "unspecified",
]);

const desktopExternalPortSchema = z.strictObject({
  kind: desktopExternalPortKindSchema,
  location: desktopExternalPortLocationSchema.default("unspecified"),
  quantity: positive,
  standard: text.optional(),
});

export type DesktopExternalPortKind = z.infer<
  typeof desktopExternalPortKindSchema
>;
type DesktopExternalPortLocation = z.infer<
  typeof desktopExternalPortLocationSchema
>;
type DesktopExternalPort = z.infer<typeof desktopExternalPortSchema>;

export function normalizeConnectivityLabel(value: string | undefined) {
  return value?.trim().replace(/\s+/g, " ").toLowerCase();
}

function validateUniqueExternalPorts(
  items: DesktopExternalPort[],
  ctx: z.RefinementCtx,
) {
  const seenEntries = new Set<string>();
  const locationsByKind = new Map<
    DesktopExternalPortKind,
    Set<DesktopExternalPortLocation>
  >();
  items.forEach((item, index) => {
    const key = JSON.stringify([
      item.location,
      item.kind,
      normalizeConnectivityLabel(item.standard) ?? null,
    ]);
    if (seenEntries.has(key)) {
      ctx.addIssue({
        code: "custom",
        path: [index],
        message: "Porta externa duplicada na ficha de conectividade",
      });
    }
    seenEntries.add(key);

    const locations = locationsByKind.get(item.kind) ?? new Set();
    locations.add(item.location);
    locationsByKind.set(item.kind, locations);
    if (locations.has("unspecified") && locations.size > 1) {
      ctx.addIssue({
        code: "custom",
        path: [index, "location"],
        message:
          "Não misture localização não informada com frente ou traseira para o mesmo tipo de porta",
      });
    }
  });
}

const ports = documented({
  items: z
    .array(desktopExternalPortSchema)
    .min(1)
    .superRefine(validateUniqueExternalPorts),
});
const evidenceSchema = z.strictObject({
  desktopId: text,
  revision: positive,
  scope: z.enum(["exact-revision", "generic"]).default("exact-revision"),
  wifi: wireless,
  bluetooth: wireless,
  ethernet,
  ports,
});

export const desktopConnectivitySchema = z
  .union([evidenceSchema, z.array(evidenceSchema)])
  .optional()
  .catch(undefined);
export type DesktopConnectivityEvidence = z.infer<typeof evidenceSchema>;

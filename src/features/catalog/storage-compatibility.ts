import { z } from "zod";
import { hasUniqueValues } from "@/lib/unique-values";
import { compareId } from "./availability";
import { catalogItemSchema, modelSchema, storageTypeSchema } from "./schemas";
import {
  caseSpecsSchema,
  motherboardSpecsSchema,
  storageSpecsSchema,
} from "./specifications";
import { allocateStorage, matchExclusive } from "./storage-allocation";

const id = modelSchema.shape.id;
const selection = z
  .strictObject({
    motherboard: z
      .object({
        id,
        role: z.literal("motherboard"),
        technical: motherboardSpecsSchema
          .pick({ storagePorts: true })
          .strip()
          .optional(),
      })
      .nullish(),
    case: z
      .object({
        id,
        role: z.literal("case"),
        technical: caseSpecsSchema
          .pick({ storageBays: true })
          .strip()
          .optional(),
      })
      .nullish(),
    storage: z
      .array(
        z.strictObject({
          model: z.object({
            id,
            role: z.literal("storage"),
            subcategory: storageTypeSchema,
            technical: storageSpecsSchema.optional(),
          }),
          quantity: catalogItemSchema.shape.quantity,
        }),
      )
      .default([]),
  })
  .refine(({ storage, motherboard, case: box }) => {
    const ids = storage.map((item) => item.model.id);
    if (motherboard) ids.push(motherboard.id);
    if (box) ids.push(box.id);
    return hasUniqueValues(ids);
  }, "Identificador duplicado");
type Selection = z.infer<typeof selection>;
function connector(format?: string) {
  if (format) return format.startsWith("M.2") ? "m2" : "sata";
}
export function storagePowerSource(format?: string) {
  if (!format) return "unknown";
  return connector(format) === "m2" ? "slot" : "sata-power";
}
function evidence({ motherboard, case: box, storage }: Selection) {
  const drives = storage
    .map(({ model, quantity }) => ({
      modelId: model.id,
      quantity,
      subcategory: model.subcategory,
      protocol: model.technical?.protocol,
      connection: model.technical?.connection,
    }))
    .sort((a, b) => compareId(a.modelId, b.modelId));
  const power = drives.map(({ modelId, quantity, connection }) => ({
    modelId,
    quantity,
    via: storagePowerSource(connection?.format),
    source: connection?.source,
  }));
  return {
    ruleId: "storage-connections",
    version: 1,
    requirement: "storage-allocation",
    drives,
    power,
    motherboard: motherboard
      ? {
          id: motherboard.id,
          storagePorts: motherboard.technical?.storagePorts,
        }
      : undefined,
    case: box
      ? { id: box.id, storageBays: box.technical?.storageBays }
      : undefined,
  } as const;
}

type Facts = ReturnType<typeof evidence>;
type Drive = Facts["drives"][number];
type Port = NonNullable<
  NonNullable<Facts["motherboard"]>["storagePorts"]
>["ports"][number];
function portCandidate(drive: Drive, port: Port) {
  const protocol =
    drive.protocol && "value" in drive.protocol
      ? drive.protocol.value
      : undefined;
  const bus = drive.connection?.interface;
  const modes = port.modes;
  const possible = modes?.filter(
    (mode) =>
      (!protocol || mode.protocol.toUpperCase() === protocol.toUpperCase()) &&
      (!bus || mode.interface.toUpperCase() === bus.toUpperCase()),
  );
  const verified = matchesPort(drive, port, Boolean(protocol && bus));
  return (possible ?? [undefined]).map((mode) => ({
    resource: {
      id: port.id,
      disables: [...(port.disables ?? []), ...(mode?.disables ?? [])],
    },
    verified,
  }));
}
function matchesPort(drive: Drive, port: Port, confirmed: boolean) {
  const format = drive.connection?.format;
  const mode = confirmed && port.modes ? true : undefined;
  if (!format) return;
  if (connector(format) !== port.kind) return false;
  if (port.kind === "sata") return mode;
  if (!port.formats) return;
  return port.formats.includes(format) && mode;
}
function failure<R extends string, A extends string>(
  status: "pending" | "conflict" | "unverified",
  reason: R,
  action: A,
  modelId?: string,
) {
  return { status, reason, action, modelId, assignments: [] };
}

type Unit = { drive: Drive; unit: number };
type Bay = NonNullable<
  NonNullable<Facts["case"]>["storageBays"]
>["bays"][number];
type Resource = Bay | Port;
function plan<T extends Resource>(
  units: Unit[],
  resources: T[],
  candidate: (
    drive: Drive,
    resource: T,
  ) => {
    verified: boolean | undefined;
    resource: { id: string; disables?: string[] };
  }[],
) {
  const sorted = [...resources].sort((a, b) => compareId(a.id, b.id));
  const candidates = units.map(({ drive }) =>
    sorted.flatMap((resource) => candidate(drive, resource)),
  );
  const known = candidates.map((options) =>
    options
      .filter((option) => option.verified)
      .map((option) => option.resource),
  );
  const allocation = allocateStorage(known);
  if (allocation) return { status: "satisfied", allocation } as const;
  const possible = candidates.map((options) =>
    options
      .filter((option) => option.verified !== false)
      .map((option) => option.resource),
  );
  const impossible = possible.findIndex((options) => !options.length);
  if (impossible >= 0)
    return {
      status: "incompatible",
      modelId: units[impossible]?.drive.modelId,
    } as const;
  if (allocateStorage(possible)) return { status: "unverified" } as const;
  return { status: "conflict", possible } as const;
}
function expand(drives: Drive[]) {
  return drives.flatMap((drive) =>
    Array.from({ length: drive.quantity }, (_, index) => ({
      drive,
      unit: index + 1,
    })),
  );
}
function quantity(drives: Drive[]) {
  return drives.reduce((sum, drive) => sum + drive.quantity, 0);
}
function planBays(box: Facts["case"], drives: Drive[]) {
  const disks = drives.filter(
    (drive) => connector(drive.connection?.format) === "sata",
  );
  const result = new Map<string, string>();
  if (!disks.length) return result;
  if (!box)
    return failure("pending", "missing-case", "select-missing-components");
  const bays = box.storageBays?.bays.filter((bay) => !bay.disabled);
  if (!bays) return failure("unverified", "missing-bays", "check-manual");
  if (quantity(disks) > bays.length)
    return failure("conflict", "insufficient-bays", "review-storage-bays");
  const units = expand(disks);
  const planResult = plan(units, bays, (drive, bay) => [
    {
      resource: bay,
      verified: bay.formats?.some(
        (format) => format === drive.connection?.format,
      ),
    },
  ]);
  if (planResult.status === "unverified")
    return failure("unverified", "unknown-bay", "check-manual");
  if (planResult.status === "incompatible")
    return failure(
      "conflict",
      "incompatible-bay",
      "review-storage-bays",
      planResult.modelId,
    );
  if (planResult.status === "conflict")
    return failure("conflict", "insufficient-bays", "review-storage-bays");
  units.forEach(({ drive, unit }, index) => {
    const bay = planResult.allocation.get(index);
    if (bay) result.set(`${drive.modelId}:${unit}`, bay.id);
  });
  return result;
}
function planPorts(
  motherboard: NonNullable<Facts["motherboard"]>,
  drives: Drive[],
) {
  const ports = motherboard.storagePorts?.ports.filter(
    (port) => !port.disabled,
  );
  if (!ports) return failure("unverified", "missing-ports", "check-manual");
  if (quantity(drives) > ports.length)
    return failure("conflict", "insufficient-ports", "review-storage-ports");
  const units = expand(drives);
  const portPlan = plan(units, ports, portCandidate);
  if (portPlan.status === "incompatible")
    return failure(
      "conflict",
      "incompatible-port",
      "review-storage-ports",
      portPlan.modelId,
    );
  if (portPlan.status === "conflict") {
    const reason = matchExclusive(portPlan.possible)
      ? "shared-ports"
      : "insufficient-compatible-ports";
    const candidates = units.map(({ drive, unit }, i) => ({
      modelId: drive.modelId,
      unit,
      portIds: [...new Set(portPlan.possible[i]?.map((option) => option.id))],
    }));
    return {
      ...failure("conflict", reason, "review-storage-ports"),
      candidates,
    };
  }
  if (portPlan.status === "unverified")
    return failure("unverified", "unknown-connection", "check-manual");
  return {
    status: "satisfied",
    units,
    allocation: portPlan.allocation,
  } as const;
}
function evaluate(facts: Facts) {
  const { drives, motherboard } = facts;
  if (!drives.length)
    return failure("pending", "missing-component", "select-missing-components");
  const bays = planBays(facts.case, drives);
  if (!(bays instanceof Map) && bays.status === "conflict")
    return { ...bays, resource: "bay" as const };
  if (!motherboard)
    return failure("pending", "missing-component", "select-missing-components");
  const portPlan = planPorts(motherboard, drives);
  if (portPlan.status !== "satisfied") return portPlan;
  if (!(bays instanceof Map)) return { ...bays, resource: "bay" as const };
  const assignments = portPlan.units.map((item, index) => ({
    modelId: item.drive.modelId,
    unit: item.unit,
    portId: portPlan.allocation.get(index)?.id,
    bayId: bays.get(`${item.drive.modelId}:${item.unit}`),
  }));
  return {
    status: "satisfied",
    reason: "allocated",
    action: "none",
    assignments,
  } as const;
}
export function checkStorageCompatibility(input: unknown) {
  const facts = evidence(selection.parse(input));
  return { ...facts, ...evaluate(facts) };
}

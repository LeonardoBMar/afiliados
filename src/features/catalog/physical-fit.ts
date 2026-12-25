import { physicalSelectionSchema } from "./physical-fit-input";
import type { Component, Parts } from "./physical-fit-input";
import type { technicalSourceSchema } from "./specifications";
import type { z } from "zod";

type Source = z.infer<typeof technicalSourceSchema>;
type Piece = { id: string; technical?: { fit?: { source: Source } } };
type Value = number | string | boolean | undefined;
type Limit = number | string[] | boolean | undefined;
function satisfies(value: Value, limit: Limit) {
  if (typeof value === "number" && typeof limit === "number")
    return value <= limit;
  if (typeof value === "string" && Array.isArray(limit))
    return limit.some((option) => option.toUpperCase() === value.toUpperCase());
  if (typeof value === "boolean" && typeof limit === "boolean")
    return value === limit;
}
function outcome(present: boolean, matches?: boolean) {
  if (!present)
    return {
      status: "pending",
      reason: "missing-component",
      action: "select-missing-components",
    } as const;
  if (matches === undefined)
    return {
      status: "unverified",
      reason: "insufficient-evidence",
      action: "check-manual",
    } as const;
  if (!matches)
    return {
      status: "conflict",
      reason: "outside-specification",
      action: "review-selection",
    } as const;
  return {
    status: "satisfied",
    reason: "within-specification",
    action: "none",
  } as const;
}
function pair(
  item?: Piece,
  target?: Piece,
  itemSource = item?.technical?.fit?.source,
) {
  return function compare(
    requirement: string,
    value: Value,
    limit: Limit,
    source = target?.technical?.fit?.source,
  ) {
    return {
      requirement,
      modelIds: [item?.id, target?.id],
      value,
      limit,
      sources: [itemSource, source],
      ...outcome(!!item && !!target, satisfies(value, limit)),
    };
  };
}
function remaining(space?: number, occupied?: number) {
  if (space !== undefined && occupied !== undefined) return space - occupied;
}

function dimensions<T extends { source: Source }>(item?: {
  technical?: { fit?: T };
}): Partial<T> {
  return item?.technical?.fit ?? {};
}
function boardFormatCheck(
  board: Component<"motherboard"> | undefined,
  box: Component<"case"> | undefined,
) {
  const value = dimensions(board).format;
  const formats = dimensions(box).boardFormats;
  const fact = box?.technical?.boardFormat;
  const compare = pair(board, box);
  if (formats || !fact || !("value" in fact))
    return compare("board-format", value, formats);
  const documented = [fact.value];
  return compare(
    "board-format",
    value,
    satisfies(value, documented) ? documented : undefined,
    fact.source,
  );
}
function chassisChecks(parts: Parts) {
  const box = parts.find((item) => item.role === "case");
  const board = parts.find((item) => item.role === "motherboard");
  const psu = parts.find((item) => item.role === "powerSupply");
  const limits = dimensions(box);
  const checkBoard = pair(board, box);
  const checkSupply = pair(psu, box);
  const boardFit = dimensions(board);
  const supply = dimensions(psu);
  return [
    boardFormatCheck(board, box),
    checkBoard("board-width", boardFit.widthMm, limits.boardWidthMm),
    checkSupply("supply-format", supply.format, limits.supplyFormats),
    checkSupply(
      "supply-length",
      supply.lengthMm,
      remaining(limits.supplyLengthMm, limits.bayIntrusionMm),
    ),
  ];
}
type Radiator = {
  cooler: Component<"cooling">;
  stack?: number;
  free?: number | null;
};
function graphicsChecks(parts: Parts, radiator?: Radiator) {
  const box = parts.find((item) => item.role === "case");
  const gpu = parts.find((item) => item.role === "graphics");
  const limits = dimensions(box);
  const size = dimensions(gpu);
  const compare = pair(gpu, box);
  const maximum = remaining(limits.gpuLengthMm, limits.fanIntrusionMm ?? 0);
  const length = radiator
    ? usableLength(maximum, radiator.stack, radiator.free)
    : maximum;
  const limit =
    length ??
    (satisfies(size.lengthMm, maximum) === false ? maximum : undefined);
  const measurement = compare("gpu-length", size.lengthMm, limit);
  const lengthCheck = radiator
    ? {
        ...measurement,
        modelIds: [...measurement.modelIds, radiator.cooler.id],
        sources: [...measurement.sources, dimensions(radiator.cooler).source],
        stack: radiator.stack,
        free: radiator.free,
      }
    : measurement;
  return [
    lengthCheck,
    compare("gpu-height", size.heightMm, limits.gpuHeightMm),
    compare("gpu-thickness", size.thicknessMm, limits.gpuThicknessMm),
    compare("gpu-slots", size.slots, limits.gpuSlots),
    compare(
      "gpu-connector",
      size.connectorClearanceMm,
      limits.connectorClearanceMm,
    ),
  ];
}

function thermalEvidence(cooler?: Component<"cooling">, cpuId?: string) {
  const records = dimensions(cooler).thermal?.filter(
    (item) => item.cpuId === cpuId,
  );
  if (records?.length === 1) return records[0];
}
function thermalCheck(cpu?: Component<"cpu">, cooler?: Component<"cooling">) {
  const proof = thermalEvidence(cooler, cpu?.id);
  const included = cpu?.technical?.cooler.state === "present";
  const present = Boolean(cpu && (cooler || included));
  const adequate = proof?.adequate;
  return {
    requirement: "thermal-support",
    modelIds: [cooler?.id, cpu?.id],
    value: adequate,
    limit: true,
    sources: [proof?.source],
    ...outcome(present, adequate),
  };
}
function memoryChecks(parts: Parts, cooler: Component<"cooling">) {
  const memory = parts
    .filter((item) => item.role === "memory")
    .sort((a, b) => a.id.localeCompare(b.id));
  const limit = dimensions(cooler).ramClearanceMm;
  if (!memory.length)
    return [pair(undefined, cooler)("ram-clearance", undefined, limit)];
  return memory.map((item) => {
    const height = item.technical?.height;
    return pair({ id: item.id }, cooler, height?.source)(
      "ram-clearance",
      height && "value" in height ? height.value : undefined,
      limit,
    );
  });
}
function connectionChecks(
  cooler: Component<"cooling">,
  board?: Component<"motherboard">,
) {
  const fit = dimensions(cooler);
  const headers = dimensions(board).headers;
  const compare = pair(cooler, board);
  const checks = [compare("fan-header", fit.fanHeader, headers)];
  if (cooler.subcategory === "liquid-cooler")
    checks.push(compare("pump-header", fit.pumpHeader, headers));
  if (!fit.lightingHeader) return checks;
  const lighting = compare("lighting-header", fit.lightingHeader, headers);
  if (lighting.status !== "conflict") return [...checks, lighting];
  return [
    ...checks,
    {
      ...lighting,
      status: "attention",
      reason: "optional-feature-unavailable",
      action: "review-lighting",
    } as const,
  ];
}
function coolingChecks(parts: Parts, cpu?: Component<"cpu">) {
  const cooler = parts.find((item) => item.role === "cooling");
  const thermal = thermalCheck(cpu, cooler);
  if (!cooler) return [thermal];
  const board = parts.find((item) => item.role === "motherboard");
  const box = parts.find((item) => item.role === "case");
  const socket = cpu?.technical?.socket;
  const fit = dimensions(cooler);
  const mount = dimensions(board);
  const checks = [
    pair(cpu && { id: cpu.id }, cooler, socket?.source)(
      "cooler-socket",
      socket && "value" in socket ? socket.value : undefined,
      fit.sockets,
    ),
    pair(board, cooler)("cooler-mount", mount.mount, fit.mounts),
    pair(cooler, board)(
      "board-clearance",
      fit.overhangMm,
      mount.coolerClearanceMm,
    ),
    ...memoryChecks(parts, cooler),
    ...connectionChecks(cooler, board),
    thermal,
  ];
  if (cooler.subcategory === "air-cooler")
    checks.push(
      pair(cooler, box)(
        "cooler-height",
        fit.heightMm,
        dimensions(box).coolerHeightMm,
      ),
    );
  return checks;
}

function usableLength(maximum?: number, stack?: number, free?: number | null) {
  if (free === null) return maximum;
  if (free === undefined || stack === undefined) return;
  return remaining(maximum, Math.max(0, stack - free));
}
function layout(parts: Parts, cooler: Component<"cooling">, position?: string) {
  const box = parts.find((item) => item.role === "case");
  const limits = dimensions(box);
  const mount = limits.positions?.find(
    (item) => item.position.toUpperCase() === position?.toUpperCase(),
  );
  const fit = dimensions(cooler);
  const stack =
    fit.radiatorThicknessMm !== undefined && fit.fanThicknessMm !== undefined
      ? fit.radiatorThicknessMm + fit.fanThicknessMm
      : undefined;
  const compare = pair(cooler, box);
  return [
    compare(
      "radiator-position",
      position,
      limits.positions?.map((item) => item.position),
    ),
    compare("radiator-length", fit.radiatorLengthMm, mount?.lengthMm),
    compare("radiator-width", fit.radiatorWidthMm, mount?.widthMm),
    compare("radiator-depth", stack, mount?.depthMm),
    ...graphicsChecks(parts, { cooler, stack, free: mount?.gpuFreeDepthMm }),
  ];
}
function placement(
  parts: Parts,
  position: string | undefined,
  requirements: ReturnType<typeof coolingChecks>,
) {
  const box = parts.find((item) => item.role === "case");
  const cooler = parts.find((item) => item.role === "cooling");
  const limits = dimensions(box);
  if (!cooler || cooler.subcategory !== "liquid-cooler")
    return { checks: graphicsChecks(parts) };
  const checks = layout(parts, cooler, position);
  const ready = requirements.every(
    (check) =>
      (check.requirement === "thermal-support" &&
        check.status !== "conflict") ||
      check.requirement === "lighting-header" ||
      check.status === "satisfied",
  );
  if (!ready || checks.every((check) => check.status === "satisfied"))
    return { checks };
  const alternative = limits.positions?.find((candidate) =>
    layout(parts, cooler, candidate.position).every(
      (check) => check.status === "satisfied",
    ),
  );
  return { checks, alternative: alternative?.position };
}
export function checkPhysicalFit(input: unknown) {
  const { parts, position } = physicalSelectionSchema.parse(input);
  const cpu = parts.find((item) => item.role === "cpu");
  const cooling = coolingChecks(parts, cpu);
  const chassis = chassisChecks(parts);
  const space = placement(parts, position, [
    ...cooling,
    ...chassis.filter((check) => check.status !== "pending"),
  ]);
  return {
    ruleId: "physical-fit",
    version: 1,
    includedCooler: cpu?.technical?.cooler,
    alternative: space.alternative,
    checks: [...chassis, ...space.checks, ...cooling],
  } as const;
}

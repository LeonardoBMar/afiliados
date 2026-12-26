import { caseFans, fanInterference } from "./case-fans";
import { physicalSelectionSchema } from "./physical-fit-input";
import {
  dimensions,
  outcome,
  pair,
  provenLimit,
  remaining,
  reserveHeader,
  satisfies,
} from "./physical-requirements";
import type { Component, Parts } from "./physical-fit-input";
type FanLayout = ReturnType<typeof caseFans>;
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
      provenLimit(
        supply.lengthMm,
        remaining(limits.supplyLengthMm, limits.bayIntrusionMm),
        limits.supplyLengthMm,
      ),
    ),
  ];
}
type Radiator = {
  cooler: Component<"cooling">;
  stack?: number;
  minimum: number;
  free?: number | null;
};
function graphicsChecks(parts: Parts, fans: FanLayout, radiator?: Radiator) {
  const box = parts.find((item) => item.role === "case");
  const gpu = parts.find((item) => item.role === "graphics");
  const limits = dimensions(box);
  const size = dimensions(gpu);
  const compare = pair(gpu, box);
  const maximum = remaining(
    limits.gpuLengthMm,
    (limits.fanIntrusionMm ?? 0) + fans.intrusion,
  );
  const length = radiator
    ? usableLength(maximum, radiator.stack, radiator.free)
    : maximum;
  const upper = radiator
    ? usableLength(maximum, radiator.minimum, radiator.free)
    : maximum;
  const limit = provenLimit(
    size.lengthMm,
    fans.unknown ? undefined : length,
    upper ?? maximum,
  );
  const gpuLength = compare("gpu-length", size.lengthMm, limit);
  const measurement = {
    ...gpuLength,
    modelIds: [...gpuLength.modelIds, ...fans.ids],
    sources: [...gpuLength.sources, ...fans.sources],
  };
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
  board: Component<"motherboard"> | undefined,
  headers?: string[],
) {
  const fit = dimensions(cooler);
  const compare = pair(cooler, board);
  const checks = [reserveHeader(compare, "fan-header", fit.fanHeader, headers)];
  if (cooler.subcategory === "liquid-cooler")
    checks.push(reserveHeader(compare, "pump-header", fit.pumpHeader, headers));
  return checks;
}
function lightingChecks(parts: Parts, headers?: string[]) {
  const cooler = parts.find((item) => item.role === "cooling");
  if (!cooler) return [];
  const fit = dimensions(cooler);
  if (!fit.lightingHeader) return [];
  const compare = pair(
    cooler,
    parts.find((item) => item.role === "motherboard"),
  );
  const lighting = compare(
    "lighting-header",
    fit.lightingHeader,
    headers?.slice(),
  );
  if (lighting.status !== "conflict") return [lighting];
  return [
    {
      ...lighting,
      status: "attention",
      reason: "optional-feature-unavailable",
      action: "review-lighting",
    } as const,
  ];
}
function coolingChecks(
  parts: Parts,
  cpu?: Component<"cpu">,
  headers?: string[],
) {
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
    ...connectionChecks(cooler, board, headers),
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
function radiatorDepth(cooler: Component<"cooling">) {
  const { radiatorThicknessMm, fanThicknessMm } = dimensions(cooler);
  const minimum = (radiatorThicknessMm ?? 0) + (fanThicknessMm ?? 0);
  const stack =
    radiatorThicknessMm !== undefined && fanThicknessMm !== undefined
      ? minimum
      : undefined;
  return { minimum, stack };
}
function layout(
  parts: Parts,
  fans: FanLayout,
  cooler: Component<"cooling">,
  position?: string,
) {
  const box = parts.find((item) => item.role === "case");
  const limits = dimensions(box);
  const mount = limits.positions?.find(
    (item) => item.position.toUpperCase() === position?.toUpperCase(),
  );
  const fit = dimensions(cooler);
  const { stack, minimum } = radiatorDepth(cooler);
  const compare = pair(cooler, box);
  return [
    compare(
      "radiator-position",
      position,
      limits.positions?.map((item) => item.position),
    ),
    compare("radiator-length", fit.radiatorLengthMm, mount?.lengthMm),
    compare("radiator-width", fit.radiatorWidthMm, mount?.widthMm),
    compare(
      "radiator-depth",
      stack ??
        (satisfies(minimum, mount?.depthMm) === false ? minimum : undefined),
      mount?.depthMm,
    ),
    ...fanInterference(fans, cooler, position),
    ...graphicsChecks(parts, fans, {
      cooler,
      stack,
      minimum,
      free: mount?.gpuFreeDepthMm,
    }),
  ];
}
function placement(
  fans: FanLayout,
  parts: Parts,
  position: string | undefined,
  requirements: { requirement: string; status: string }[],
) {
  const box = parts.find((item) => item.role === "case");
  const cooler = parts.find((item) => item.role === "cooling");
  const limits = dimensions(box);
  if (!cooler || cooler.subcategory !== "liquid-cooler")
    return { checks: graphicsChecks(parts, fans) };
  const checks = layout(parts, fans, cooler, position);
  const ready = requirements.every(
    (check) =>
      (check.requirement === "thermal-support" &&
        check.status !== "conflict") ||
      check.status === "satisfied",
  );
  if (!ready || checks.every((check) => check.status === "satisfied"))
    return { checks };
  const alternative = limits.positions?.find((candidate) =>
    layout(parts, fans, cooler, candidate.position).every(
      (check) => check.status === "satisfied",
    ),
  );
  return { checks, alternative: alternative?.position };
}
export function checkPhysicalFit(input: unknown) {
  const { parts, position, fans } = physicalSelectionSchema.parse(input);
  const cpu = parts.find((item) => item.role === "cpu");
  const headers = dimensions(
    parts.find((item) => item.role === "motherboard"),
  ).headers?.slice();
  const cooling = coolingChecks(parts, cpu, headers);
  const fanLayout = caseFans(parts, fans, headers);
  const chassis = chassisChecks(parts);
  const space = placement(fanLayout, parts, position, [
    ...fanLayout.checks,
    ...cooling,
    ...chassis.filter((check) => check.status !== "pending"),
  ]);
  return {
    ruleId: "physical-fit",
    version: 1,
    dedicatedGraphicsSelected: parts.some((item) => item.role === "graphics"),
    includedCooler: cpu?.technical?.cooler,
    alternative: space.alternative,
    checks: [
      ...chassis,
      ...fanLayout.checks,
      ...space.checks,
      ...cooling,
      ...lightingChecks(parts, headers),
    ],
  } as const;
}

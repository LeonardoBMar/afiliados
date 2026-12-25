import { dimensions, pair, reserveHeader } from "./physical-requirements";
import type { Component, Fans, Parts } from "./physical-fit-input";

function fanMount(fan: Fans[number], box?: Component<"case">) {
  const positions = dimensions(box).fanPositions;
  const mount = positions?.find(
    (item) => item.position.toUpperCase() === fan.position.toUpperCase(),
  );
  const diameter = fan.model.technical?.fanDiameter;
  const thickness = dimensions(fan.model).fanThicknessMm;
  const compare = pair(fan.model, box);
  return {
    fan,
    mount,
    thickness,
    checks: [
      compare(
        "fan-position",
        fan.position,
        positions?.map((item) => item.position),
      ),
      pair(fan.model, box, diameter?.source)(
        "fan-diameter",
        diameter && "value" in diameter ? diameter.value : undefined,
        mount?.diametersMm,
      ),
      compare("fan-depth", thickness, mount?.depthMm),
    ],
  };
}
type Mount = ReturnType<typeof fanMount>;
function intrusionDepth({ mount, thickness }: Mount) {
  const free = mount?.gpuFreeDepthMm;
  if (free === null) return 0;
  if (free !== undefined && thickness !== undefined)
    return Math.max(0, thickness - free);
}
export function caseFans(parts: Parts, fans: Fans, headers?: string[]) {
  const box = parts.find((item) => item.role === "case");
  const board = parts.find((item) => item.role === "motherboard");
  const controller = dimensions(box).controllerHeaders?.slice();
  const mounts = fans
    .sort((a, b) => a.position.localeCompare(b.position))
    .map((fan) => fanMount(fan, box));
  const checks = mounts.flatMap(({ fan, checks }) => {
    const external = fan.connection === "controller";
    const target = external ? box : board;
    const connection = reserveHeader(
      pair(fan.model, target),
      "case-fan-header",
      dimensions(fan.model).fanHeader,
      external ? controller : headers,
    );
    return [...checks, connection].map((check) => ({
      ...check,
      position: fan.position,
      origin: fan.origin,
    }));
  });
  const additional = mounts.filter((item) => item.fan.origin === "additional");
  const depths = additional.map(intrusionDepth);
  return {
    checks,
    mounts,
    box,
    ids: additional.map((item) => item.fan.model.id),
    sources: additional.map((item) => dimensions(item.fan.model).source),
    unknown: depths.includes(undefined),
    intrusion: depths.reduce<number>(
      (max, value) => Math.max(max, value ?? 0),
      0,
    ),
  };
}
export function fanInterference(
  layout: ReturnType<typeof caseFans>,
  cooler: Component<"cooling">,
  position?: string,
) {
  return layout.mounts.map(({ fan, mount }) => {
    const blocked = mount?.blockedRadiators;
    const allowed = dimensions(layout.box)
      .positions?.map((item) => item.position)
      .filter(
        (item) =>
          !blocked?.some((name) => name.toUpperCase() === item.toUpperCase()),
      );
    const check = pair(fan.model, layout.box)(
      "fan-radiator",
      position,
      blocked ? allowed : undefined,
    );
    return {
      ...check,
      modelIds: [...check.modelIds, cooler.id],
      fanPosition: fan.position,
    };
  });
}

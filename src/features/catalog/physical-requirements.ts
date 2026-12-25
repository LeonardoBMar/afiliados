import type { technicalSourceSchema } from "./specifications";
import type { z } from "zod";

type Source = z.infer<typeof technicalSourceSchema>;
type Piece = { id: string; technical?: { fit?: { source: Source } } };
type Value = number | string | undefined;
type Limit = number | number[] | string[] | undefined;
export function satisfies(value: Value, limit: Limit) {
  if (typeof value === "number" && typeof limit === "number")
    return value <= limit;
  if (typeof value === "number" && Array.isArray(limit))
    return limit.some((option) => option === value);
  if (typeof value === "string" && Array.isArray(limit))
    return limit.some(
      (option) => String(option).toUpperCase() === value.toUpperCase(),
    );
}
export function outcome(present: boolean, matches?: boolean) {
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
export function pair(
  item?: Piece,
  target?: Piece,
  itemSource = item?.technical?.fit?.source,
) {
  return function compare<const R extends string>(
    requirement: R,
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
export function provenLimit(value?: number, exact?: number, maximum?: number) {
  return exact ?? (satisfies(value, maximum) === false ? maximum : undefined);
}
export function remaining(space?: number, occupied?: number) {
  if (space !== undefined && occupied !== undefined) return space - occupied;
}

export function dimensions<T extends { source: Source }>(item?: {
  technical?: { fit?: T };
}): Partial<T> {
  return item?.technical?.fit ?? {};
}

export function reserveHeader(
  compare: ReturnType<typeof pair>,
  requirement: string,
  header?: string,
  headers?: string[],
) {
  const result = compare(requirement, header, headers?.slice());
  if (headers && result.status === "satisfied") {
    const index = headers.findIndex(
      (value) => value.toUpperCase() === header?.toUpperCase(),
    );
    headers.splice(index, 1);
  }
  return result;
}

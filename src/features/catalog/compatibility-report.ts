import { compareId } from "./availability";

export type OccurrenceInput = {
  ruleId: string;
  version: number;
  requirement: string;
  modelIds: readonly (string | undefined)[];
  status: "pending" | "satisfied" | "unverified" | "attention" | "conflict";
  reason: string;
  action: string;
  partial?: boolean;
  position?: string;
};

type Status = OccurrenceInput["status"];
type Occurrence = ReturnType<typeof normalizeOccurrence>;

export const severity: Record<Status, number> = {
  satisfied: 0,
  unverified: 1,
  pending: 2,
  attention: 3,
  conflict: 4,
};

export function summarizeCompatibility(
  modelIds: readonly string[],
  inputs: readonly OccurrenceInput[],
) {
  const uniqueOccurrences = new Map<string, Occurrence>();
  for (const input of inputs) {
    const occurrence = normalizeOccurrence(input);
    const previous = uniqueOccurrences.get(occurrence.id);
    uniqueOccurrences.set(
      occurrence.id,
      previous ? mergeOccurrences(previous, occurrence) : occurrence,
    );
  }

  const occurrences = [...uniqueOccurrences.values()].sort((first, second) =>
    compareId(first.id, second.id),
  );
  const lines = [...new Set(modelIds)].sort(compareId).map((modelId) => {
    const occurrenceIds: string[] = [];
    return { modelId, occurrenceIds };
  });
  const lineOccurrences = new Map(
    lines.map((line) => [line.modelId, line.occurrenceIds]),
  );

  for (const occurrence of occurrences) {
    for (const modelId of occurrence.modelIds) {
      lineOccurrences.get(modelId)?.push(occurrence.id);
    }
  }

  return { occurrences, lines, summary: summarizeOccurrences(occurrences) };
}

function normalizeOccurrence(input: OccurrenceInput) {
  const { ruleId, version, requirement, position, status, reason, action } =
    input;
  const modelIds = [
    ...new Set(input.modelIds.filter((id) => id !== undefined)),
  ].sort(compareId);
  const id = JSON.stringify([
    ruleId,
    version,
    requirement,
    modelIds,
    position ?? null,
  ]);

  return {
    id,
    ruleId,
    version,
    requirement,
    position,
    modelIds,
    status,
    reason,
    action,
    partial: input.partial ?? false,
  };
}

function mergeOccurrences(first: Occurrence, second: Occurrence) {
  // Use the most restrictive result and break ties without depending on input order.
  const comparison =
    severity[second.status] - severity[first.status] ||
    compareId(first.reason, second.reason) ||
    compareId(first.action, second.action);
  const selected = comparison <= 0 ? first : second;
  return { ...selected, partial: first.partial || second.partial };
}

function summarizeOccurrences(occurrences: readonly Occurrence[]) {
  let status: Status = "satisfied";
  let conflicts = 0;
  let partial = occurrences.length === 0;

  for (const occurrence of occurrences) {
    if (severity[occurrence.status] > severity[status])
      status = occurrence.status;
    if (occurrence.status === "conflict") conflicts += 1;
    partial ||=
      occurrence.partial ||
      occurrence.status === "pending" ||
      occurrence.status === "unverified";
  }

  if (status === "satisfied" && partial) status = "unverified";
  return { status, conflicts, partial };
}

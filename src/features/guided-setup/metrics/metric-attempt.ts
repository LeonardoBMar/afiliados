import { brasiliaDay, canRecover } from "./metrics-calendar";
import { metricProfile } from "./metrics-schemas";
import type {
  Counts,
  GuidedMetricsEvent,
  Profile,
  Started,
} from "./metrics-schemas";
import type { Model } from "@/features/catalog/schemas";
type Presented = Extract<GuidedMetricsEvent, { type: "presented" }>;
type ExitEvent = Extract<GuidedMetricsEvent, { type: "exited" | "blocked" }>;

type Modality = NonNullable<Presented["displayed"]>;
type Path = {
  switches: number;
  exited?: boolean;
  opened?: boolean;
  cancelled?: boolean;
  visited?: boolean;
};
export type Attempt = Profile & {
  startedAt: number;
  day: number;
  status: "processing" | "interrupted" | Presented["result"];
  preference: Started["preference"];
  displayed?: Modality;
  outcomes?: Presented["outcomes"];
  comparison?: boolean;
  desktop: Path;
  parts: Path;
  measured?: boolean;
  band?: Presented["band"];
  roles?: Partial<Record<Model["role"], true>>;
  increased?: boolean;
  decreased?: boolean;
  lastBlockedDelivery?: string;
  exitDiagnostics: Partial<Counts["exitDiagnostics"]>;
};

export function startAttempt(
  event: Started,
  timestamp: number,
): Attempt | undefined {
  const { confirmedAt } = event;

  const startedAt = confirmedAt
    ? Math.min(timestamp, Date.parse(confirmedAt))
    : timestamp;
  if (!canRecover(startedAt, timestamp)) return;
  return {
    ...metricProfile(event),
    startedAt,
    day: brasiliaDay(startedAt),
    status: "processing",
    preference: event.preference,
    desktop: { switches: 0 },
    parts: { switches: 0 },
    exitDiagnostics: {},
  };
}

export function transition(
  attempt: Attempt,
  event: Exclude<GuidedMetricsEvent, Started>,
): Attempt | undefined {
  const { status } = attempt;
  if (event.type === "interrupted")
    return status === "processing"
      ? { ...attempt, status: "interrupted" }
      : undefined;
  if (event.type === "presented") return present(attempt, event);
  if (event.type === "switched") return switchTo(attempt, event.modality);
  if (event.type === "customized")
    return attempt.parts.visited ? customize(attempt, event) : undefined;
  return interact(attempt, event);
}
function interact(
  attempt: Attempt,
  event:
    ExitEvent | Extract<GuidedMetricsEvent, { type: "opened" | "cancelled" }>,
) {
  const modality = event.modality ?? "parts";
  const path = attempt[modality];
  if (!path.visited) return;
  if (event.type === "cancelled" || event.type === "opened")
    return path[event.type]
      ? undefined
      : { ...attempt, [modality]: { ...path, [event.type]: true } };
  return recordExit(attempt, event);
}

function switchTo(attempt: Attempt, modality: Modality): Attempt | undefined {
  if (
    attempt.displayed === modality ||
    attempt.outcomes?.[modality] !== "recommended"
  )
    return;
  const path = attempt[modality];
  return {
    ...attempt,
    status: attempt.status === "error" ? "recommended" : attempt.status,
    displayed: modality,
    [modality]: { ...path, visited: true, switches: path.switches + 1 },
  };
}
function recordExit(attempt: Attempt, event: ExitEvent): Attempt | undefined {
  const modality = event.modality ?? "parts";
  if (attempt.outcomes && attempt.outcomes[modality] !== "recommended") return;
  if (event.type === "exited") {
    const path = attempt[modality];
    return path.exited
      ? undefined
      : { ...attempt, [modality]: { ...path, exited: true } };
  }
  const { deliveryId, reason } = event;
  if (deliveryId && deliveryId === attempt.lastBlockedDelivery) return;
  return {
    ...attempt,
    lastBlockedDelivery: deliveryId,
    exitDiagnostics: {
      ...attempt.exitDiagnostics,
      [reason]: (attempt.exitDiagnostics[reason] ?? 0) + 1,
    },
  };
}

function present(attempt: Attempt, event: Presented): Attempt | undefined {
  if (attempt.status !== "processing" && attempt.status !== "error") return;
  if (
    (event.measured || event.band) &&
    ("workload" in attempt || event.result !== "recommended")
  )
    return;
  const displayed = event.displayed ?? "parts";
  if (event.outcomes && event.outcomes[displayed] !== event.result) return;
  return {
    ...attempt,
    [displayed]: {
      ...attempt[displayed],
      visited: event.result === "recommended",
    },
    status: event.result,
    displayed,
    outcomes: event.outcomes,
    comparison: event.comparison,
    measured: event.measured,
    band: event.band,
  };
}
function customize(
  attempt: Attempt,
  { role, cost }: Extract<GuidedMetricsEvent, { type: "customized" }>,
): Attempt | undefined {
  const increased = attempt.increased || cost === "higher";
  const decreased = attempt.decreased || cost === "lower";
  if (
    attempt.roles?.[role] &&
    increased === attempt.increased &&
    decreased === attempt.decreased
  )
    return;
  return {
    ...attempt,
    parts: { ...attempt.parts, opened: true },
    increased,
    decreased,
    roles: { ...attempt.roles, [role]: true },
  };
}

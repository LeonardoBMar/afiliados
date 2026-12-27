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

export type Attempt = Profile & {
  startedAt: number;
  day: number;
  status: "processing" | "interrupted" | Presented["result"];
  hasExited: boolean;
  measured?: boolean;
  band?: Presented["band"];
  opened?: boolean;
  cancelled?: boolean;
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
    hasExited: false,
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
  if (status !== "recommended") return;
  if (event.type === "cancelled")
    return attempt.cancelled ? undefined : { ...attempt, cancelled: true };
  if (event.type === "opened")
    return attempt.opened ? undefined : { ...attempt, opened: true };
  if (event.type === "customized") return customize(attempt, event);
  return recordExit(attempt, event);
}

function recordExit(attempt: Attempt, event: ExitEvent): Attempt | undefined {
  if (event.type === "exited")
    return attempt.hasExited ? undefined : { ...attempt, hasExited: true };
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
  return {
    ...attempt,
    status: event.result,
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
    opened: true,
    increased,
    decreased,
    roles: { ...attempt.roles, [role]: true },
  };
}

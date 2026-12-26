import { brasiliaDay, canRecover } from "./metrics-calendar";
import type {
  Counts,
  GuidedMetricsEvent,
  Profile,
  Started,
} from "./metrics-schemas";
type Presented = Extract<GuidedMetricsEvent, { type: "presented" }>;
type ExitEvent = Extract<GuidedMetricsEvent, { type: "exited" | "blocked" }>;

export type Attempt = Profile & {
  startedAt: number;
  day: number;
  status: "processing" | "interrupted" | Presented["result"];
  hasExited: boolean;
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
    ...("workload" in event
      ? { purpose: event.purpose, workload: event.workload }
      : { game: event.game, priority: event.priority }),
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
  if (event.type === "presented")
    return status === "processing" || status === "error"
      ? { ...attempt, status: event.result }
      : undefined;
  return recordExit(attempt, event);
}

function recordExit(attempt: Attempt, event: ExitEvent): Attempt | undefined {
  if (attempt.status !== "recommended") return;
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

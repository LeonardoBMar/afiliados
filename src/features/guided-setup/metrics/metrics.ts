import { startAttempt, transition } from "./metric-attempt";
import { countAttempt, summarizeMetrics } from "./metric-counts";
import {
  brasiliaDay,
  canRecover,
  expirationDay,
  individualRetentionMs,
} from "./metrics-calendar";
import { guidedMetricsEventSchema } from "./metrics-schemas";
import type { Attempt } from "./metric-attempt";
import type { ProfileCounts } from "./metric-counts";
import type {
  Counts,
  GuidedMetricsPeriod,
  ProfileKey,
} from "./metrics-schemas";

export { profileKey } from "./metric-counts";
export {
  guidedMetricsPeriodSchema,
  guidedExitDiagnosticSchema,
  guidedMetricsEventSchema,
  guidedMetricsSummarySchema,
  type GuidedMetricsEvent,
  type GuidedMetricsPeriod,
  type GuidedMetricsSummary,
  type ProfileKey,
} from "./metrics-schemas";
function createRetention(now: () => Date) {
  const attempts = new Map<string, Attempt>();
  const aggregates = new Map<number, ProfileCounts>();
  let nextCompaction = Infinity;
  let nextExpiryDay = Infinity;

  // Leituras, escritas e a limpeza de sessões ociosas usam a mesma regra.
  function maintain() {
    const timestamp = now().getTime();
    const today = brasiliaDay(timestamp);
    if (today >= nextExpiryDay) {
      nextExpiryDay = Infinity;
      for (const day of aggregates.keys()) {
        const expiration = expirationDay(day);
        if (today >= expiration) aggregates.delete(day);
        else nextExpiryDay = Math.min(nextExpiryDay, expiration);
      }
    }

    if (timestamp >= nextCompaction) compact(timestamp, today);
    return { timestamp, today };
  }

  function compact(timestamp: number, today: number) {
    nextCompaction = Infinity;
    for (const [id, attempt] of attempts) {
      const retentionLimit = attempt.startedAt + individualRetentionMs;
      if (timestamp < retentionLimit) {
        nextCompaction = Math.min(nextCompaction, retentionLimit);
        continue;
      }

      attempts.delete(id);
      const { day } = attempt;
      const expiration = expirationDay(day);
      if (today >= expiration) continue;

      const profiles = aggregates.get(day) ?? new Map<ProfileKey, Counts>();
      countAttempt(profiles, attempt, timestamp);
      aggregates.set(day, profiles);
      nextExpiryDay = Math.min(nextExpiryDay, expiration);
    }
  }

  return {
    attempts,
    aggregates,
    maintain,
    nextCompactionAt() {
      return nextCompaction;
    },
    schedule(startedAt: number) {
      nextCompaction = Math.min(
        nextCompaction,
        startedAt + individualRetentionMs,
      );
    },
  };
}

export function createGuidedMetrics({ now }: { now: () => Date }) {
  const { attempts, aggregates, maintain, nextCompactionAt, schedule } =
    createRetention(now);
  function record(input: unknown) {
    const { success, data: event } = guidedMetricsEventSchema.safeParse(input);
    if (!success) return false;
    const { timestamp } = maintain();
    const previous = attempts.get(event.attemptId);
    if (event.type === "started") {
      if (previous) return false;
      const attempt = startAttempt(event, timestamp);
      if (!attempt) return false;
      attempts.set(event.attemptId, attempt);
      schedule(attempt.startedAt);
      return true;
    }
    if (!previous || !canRecover(previous.startedAt, timestamp)) return false;
    const next = transition(previous, event);
    if (!next) return false;
    attempts.set(event.attemptId, next);
    return true;
  }
  function summarize(period: GuidedMetricsPeriod) {
    return summarizeMetrics(period, attempts, aggregates, maintain());
  }
  function cleanup() {
    maintain();
    return { individual: attempts.size, days: aggregates.size };
  }
  return { record, summarize, cleanup, nextCompactionAt };
}

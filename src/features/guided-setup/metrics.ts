import { z } from "zod";
import { gameSchema, prioritySchema } from "../catalog/schemas";
import { guidedRecoveryMs, guidedSubmissionSchema } from "./schemas";

export const guidedMetricsPeriodSchema = z.enum([
  "today",
  "week",
  "month",
  "all",
]);
export type GuidedMetricsPeriod = z.infer<typeof guidedMetricsPeriodSchema>;

export const guidedExitDiagnosticSchema = z.enum([
  "price",
  "store",
  "affiliate",
  "destination",
  "expired",
  "out-of-stock",
  "seller-suspended",
  "offer",
  "tower-replaced",
  "over-budget",
  "unavailable",
  "popup",
  "reconfirmation",
]);

const profileShape = { game: gameSchema, priority: prioritySchema };
const attemptId = guidedSubmissionSchema.shape.attemptId;
export const guidedMetricsEventSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("started"),
    attemptId,
    confirmedAt: z.iso.datetime().optional(),
    ...profileShape,
  }),
  z.strictObject({
    type: z.literal("presented"),
    attemptId,
    result: z.enum(["recommended", "over-budget", "unavailable", "error"]),
  }),
  z.strictObject({ type: z.literal("interrupted"), attemptId }),
  z.strictObject({ type: z.literal("exited"), attemptId }),
  z.strictObject({
    type: z.literal("blocked"),
    deliveryId: z.uuidv4().optional(),
    attemptId,
    reason: guidedExitDiagnosticSchema,
  }),
]);
export type GuidedMetricsEvent = z.infer<typeof guidedMetricsEventSchema>;

const countSchema = z.int().nonnegative();
const rateSchema = z.number().min(0).max(1).nullable();
const numericCountsSchema = z.strictObject({
  attempts: countSchema,
  recommendations: countSchema,
  overBudget: countSchema,
  unavailable: countSchema,
  interrupted: countSchema,
  processing: countSchema,
  recoverableErrors: countSchema,
  technicalFailures: countSchema,
  exits: countSchema,
});
const countsSchema = numericCountsSchema.extend({
  exitDiagnostics: z.record(guidedExitDiagnosticSchema, countSchema),
});
const countsAndRatesSchema = countsSchema.extend({
  commercialResults: countSchema,
  coverageRate: rateSchema,
  exitRate: rateSchema,
  technicalFailureRate: rateSchema,
});
export const guidedMetricsSummarySchema = z.strictObject({
  period: guidedMetricsPeriodSchema,
  total: countsAndRatesSchema,
  profiles: z.array(countsAndRatesSchema.extend(profileShape)).length(4),
});
export type GuidedMetricsSummary = z.infer<typeof guidedMetricsSummarySchema>;

type Counts = z.infer<typeof countsSchema>;
type Profile = Pick<
  Extract<GuidedMetricsEvent, { type: "started" }>,
  "game" | "priority"
>;
export type ProfileKey = `${Profile["game"]}:${Profile["priority"]}`;

type Presentation = Extract<
  GuidedMetricsEvent,
  { type: "presented" }
>["result"];
type Attempt = Profile & {
  startedAt: number;
  day: number;
  status: "processing" | "interrupted" | Presentation;
  hasExited: boolean;
  lastBlockedDelivery?: string;
  exitDiagnostics: Partial<Counts["exitDiagnostics"]>;
};

function emptyCounts(): Counts {
  return {
    attempts: 0,
    recommendations: 0,
    overBudget: 0,
    unavailable: 0,
    interrupted: 0,
    processing: 0,
    recoverableErrors: 0,
    technicalFailures: 0,
    exits: 0,
    exitDiagnostics: {
      price: 0,
      store: 0,
      affiliate: 0,
      destination: 0,
      expired: 0,
      "out-of-stock": 0,
      "seller-suspended": 0,
      offer: 0,
      "tower-replaced": 0,
      "over-budget": 0,
      unavailable: 0,
      popup: 0,
      reconfirmation: 0,
    },
  };
}

function withRates(counts: Counts) {
  const commercialResults =
    counts.recommendations + counts.overBudget + counts.unavailable;
  const completed = commercialResults + counts.technicalFailures;
  return {
    ...counts,
    commercialResults,
    coverageRate: rate(counts.recommendations, commercialResults),
    exitRate: rate(counts.exits, counts.recommendations),
    technicalFailureRate: rate(counts.technicalFailures, completed),
  };
}

function rate(numerator: number, denominator: number) {
  return denominator === 0 ? null : numerator / denominator;
}

const statusCounts = {
  processing: "processing",
  interrupted: "interrupted",
  recommended: "recommendations",
  "over-budget": "overBudget",
  unavailable: "unavailable",
} as const;

function countAttempt(counts: Counts, attempt: Attempt, now: number) {
  counts.attempts++;
  const key =
    attempt.status === "error"
      ? now - attempt.startedAt < guidedRecoveryMs
        ? "recoverableErrors"
        : "technicalFailures"
      : statusCounts[attempt.status];
  counts[key]++;
  if (attempt.hasExited) counts.exits++;
  for (const reason of guidedExitDiagnosticSchema.options) {
    counts.exitDiagnostics[reason] += attempt.exitDiagnostics[reason] ?? 0;
  }
}

const dayMs = 24 * 60 * 60 * 1_000;
const individualRetentionMs = 30 * dayMs;
const aggregateRetentionMonths = 24;
const brasiliaDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function brasiliaDay(timestamp: number) {
  const parts = brasiliaDate.formatToParts(timestamp);
  const year = Number(parts.find(({ type }) => type === "year")?.value);
  const month = Number(parts.find(({ type }) => type === "month")?.value);
  const day = Number(parts.find(({ type }) => type === "day")?.value);
  return Date.UTC(year, month - 1, day) / dayMs;
}

function expirationDay(day: number) {
  const date = new Date(day * dayMs);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + aggregateRetentionMonths;
  const lastDayOfMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return (
    Date.UTC(year, month, Math.min(date.getUTCDate(), lastDayOfMonth)) / dayMs
  );
}

export function profileKey({ game, priority }: Profile): ProfileKey {
  return `${game}:${priority}`;
}

const countKeys = numericCountsSchema.keyof().options;

function addCounts(total: Counts, counts: Counts) {
  const { exitDiagnostics, ...metrics } = counts;
  for (const key of countKeys) {
    total[key] += metrics[key];
  }
  for (const reason of guidedExitDiagnosticSchema.options) {
    total.exitDiagnostics[reason] += exitDiagnostics[reason];
  }
}

const periodDays = { today: 1, week: 7, month: 30, all: Infinity };

export function createGuidedMetrics({ now }: { now: () => Date }) {
  const attempts = new Map<string, Attempt>();
  const aggregates = new Map<number, Map<ProfileKey, Counts>>();
  let nextCompaction = Infinity;
  let nextAggregateExpiration = Infinity;

  // Leituras, escritas e a limpeza de sessões ociosas usam a mesma regra.
  function maintain(timestamp: number, today: number) {
    if (today >= nextAggregateExpiration) {
      nextAggregateExpiration = Infinity;
      for (const day of aggregates.keys()) {
        const expiration = expirationDay(day);
        if (today >= expiration) aggregates.delete(day);
        else
          nextAggregateExpiration = Math.min(
            nextAggregateExpiration,
            expiration,
          );
      }
    }

    if (timestamp < nextCompaction) return;
    nextCompaction = Infinity;
    for (const [id, attempt] of attempts) {
      const retentionLimit = attempt.startedAt + individualRetentionMs;
      if (timestamp < retentionLimit) {
        nextCompaction = Math.min(nextCompaction, retentionLimit);
        continue;
      }

      attempts.delete(id);
      const expiration = expirationDay(attempt.day);
      if (today >= expiration) continue;

      const profiles =
        aggregates.get(attempt.day) ?? new Map<ProfileKey, Counts>();
      const key = profileKey(attempt);
      const counts = profiles.get(key) ?? emptyCounts();
      countAttempt(counts, attempt, timestamp);
      profiles.set(key, counts);
      aggregates.set(attempt.day, profiles);
      nextAggregateExpiration = Math.min(nextAggregateExpiration, expiration);
    }
  }

  function record(input: unknown) {
    const parsed = guidedMetricsEventSchema.safeParse(input);
    if (!parsed.success) return false;
    const event = parsed.data;
    const timestamp = now().getTime();
    const today = brasiliaDay(timestamp);
    maintain(timestamp, today);
    const attempt = attempts.get(event.attemptId);
    if (event.type === "started") {
      if (attempt) return false;
      const startedAt = event.confirmedAt
        ? Math.min(timestamp, Date.parse(event.confirmedAt))
        : timestamp;
      if (timestamp - startedAt >= guidedRecoveryMs) return false;
      attempts.set(event.attemptId, {
        game: event.game,
        priority: event.priority,
        startedAt,
        day: brasiliaDay(startedAt),
        status: "processing",
        hasExited: false,
        exitDiagnostics: {},
      });
      nextCompaction = Math.min(
        nextCompaction,
        startedAt + individualRetentionMs,
      );
      return true;
    }
    if (!attempt || timestamp - attempt.startedAt >= guidedRecoveryMs)
      return false;
    switch (event.type) {
      case "presented":
        if (attempt.status !== "processing" && attempt.status !== "error")
          return false;
        attempt.status = event.result;
        return true;
      case "interrupted":
        if (attempt.status !== "processing") return false;
        attempt.status = "interrupted";
        return true;
      case "exited":
        if (attempt.status !== "recommended" || attempt.hasExited) return false;
        attempt.hasExited = true;
        return true;
      case "blocked":
        if (attempt.status !== "recommended") return false;
        // A fila envia na ordem e só avança após a confirmação do servidor.
        if (
          event.deliveryId &&
          event.deliveryId === attempt.lastBlockedDelivery
        )
          return false;
        attempt.lastBlockedDelivery = event.deliveryId;
        attempt.exitDiagnostics[event.reason] =
          (attempt.exitDiagnostics[event.reason] ?? 0) + 1;
        return true;
    }
  }

  function summarize(period: GuidedMetricsPeriod): GuidedMetricsSummary {
    const timestamp = now().getTime();
    const today = brasiliaDay(timestamp);
    maintain(timestamp, today);
    const firstDay = today - periodDays[period] + 1;
    const includesDay = (day: number) => day >= firstDay && day <= today;
    const countsByProfile = new Map<ProfileKey, Counts>();

    function countsFor(key: ProfileKey) {
      const existing = countsByProfile.get(key);
      if (existing) return existing;
      const counts = emptyCounts();
      countsByProfile.set(key, counts);
      return counts;
    }

    for (const attempt of attempts.values()) {
      if (includesDay(attempt.day))
        countAttempt(countsFor(profileKey(attempt)), attempt, timestamp);
    }
    for (const [day, profiles] of aggregates) {
      if (!includesDay(day)) continue;
      for (const [key, counts] of profiles) addCounts(countsFor(key), counts);
    }

    const total = emptyCounts();
    const profiles = gameSchema.options.flatMap((game) =>
      prioritySchema.options.map((priority) => {
        const profile = { game, priority };
        const counts = countsFor(profileKey(profile));
        addCounts(total, counts);
        return { ...profile, ...withRates(counts) };
      }),
    );
    return { period, total: withRates(total), profiles };
  }

  function cleanup() {
    const timestamp = now().getTime();
    maintain(timestamp, brasiliaDay(timestamp));
    return { individual: attempts.size, days: aggregates.size };
  }
  return { record, summarize, cleanup, nextCompactionAt: () => nextCompaction };
}

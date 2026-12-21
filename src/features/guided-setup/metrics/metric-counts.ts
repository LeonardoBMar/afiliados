import { gameSchema, prioritySchema } from "@/features/catalog/schemas";
import { canRecover } from "./metrics-calendar";
import { countKeys, guidedExitDiagnosticSchema } from "./metrics-schemas";
import type { Attempt } from "./metric-attempt";
import type {
  Counts,
  GuidedMetricsPeriod,
  GuidedMetricsSummary,
  Profile,
  ProfileKey,
} from "./metrics-schemas";
export type ProfileCounts = Map<ProfileKey, Counts>;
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
      seller: 0,
      delivery: 0,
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

export function countAttempt(
  profiles: ProfileCounts,
  attempt: Attempt,
  now: number,
) {
  const counts = countsFor(profiles, profileKey(attempt));
  counts.attempts++;
  const failureKey = canRecover(attempt.startedAt, now)
    ? "recoverableErrors"
    : "technicalFailures";
  const key =
    attempt.status === "error" ? failureKey : statusCounts[attempt.status];
  counts[key]++;
  if (attempt.hasExited) counts.exits++;
  for (const reason of guidedExitDiagnosticSchema.options) {
    counts.exitDiagnostics[reason] += attempt.exitDiagnostics[reason] ?? 0;
  }
}

export function profileKey({ game, priority }: Profile): ProfileKey {
  return `${game}:${priority}`;
}

function countsFor(profiles: ProfileCounts, key: ProfileKey) {
  const existing = profiles.get(key);
  if (existing) return existing;
  const counts = emptyCounts();
  profiles.set(key, counts);
  return counts;
}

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

export function summarizeMetrics(
  period: GuidedMetricsPeriod,
  attempts: Map<string, Attempt>,
  aggregates: Map<number, ProfileCounts>,
  { timestamp, today }: { timestamp: number; today: number },
): GuidedMetricsSummary {
  const firstDay = today - periodDays[period] + 1;
  function includesDay(day: number) {
    return day >= firstDay && day <= today;
  }
  const byProfile = new Map<ProfileKey, Counts>();

  for (const attempt of attempts.values()) {
    if (includesDay(attempt.day)) countAttempt(byProfile, attempt, timestamp);
  }
  for (const [day, profiles] of aggregates) {
    if (!includesDay(day)) continue;
    for (const [key, counts] of profiles)
      addCounts(countsFor(byProfile, key), counts);
  }

  const total = emptyCounts();
  const profiles = gameSchema.options.flatMap((game) =>
    prioritySchema.options.map((priority) => {
      const profile = { game, priority };
      const counts = countsFor(byProfile, profileKey(profile));
      addCounts(total, counts);
      return { ...profile, ...withRates(counts) };
    }),
  );
  return { period, total: withRates(total), profiles };
}

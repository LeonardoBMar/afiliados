import { modelSchema } from "@/features/catalog/schemas";
import { canRecover } from "./metrics-calendar";
import {
  countKeys,
  emptyModality,
  guidedExitDiagnosticSchema,
  metricProfiles,
  modalityCountKeys,
  priceBandSchema,
} from "./metrics-schemas";
import type { Attempt } from "./metric-attempt";
import type {
  Counts,
  GuidedMetricsPeriod,
  GuidedMetricsSummary,
  Profile,
  ProfileKey,
} from "./metrics-schemas";
type Totals = Counts & {
  shown: number;
  games: number;
  measured: number;
  fpsByPrice: GuidedMetricsSummary["total"]["fpsByPrice"];
};
export type ProfileCounts = Map<ProfileKey, Totals>;
function emptyCounts(): Totals {
  return {
    attempts: 0,
    comparePreferences: 0,
    comparisons: 0,
    desktop: emptyModality(),
    parts: emptyModality(),
    workbench: 0,
    customizations: 0,
    cancellations: 0,
    costIncreases: 0,
    costDecreases: 0,
    roles: {},
    shown: 0,
    games: 0,
    fpsByPrice: {},
    measured: 0,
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

function withRates({ shown, games, measured, ...counts }: Totals) {
  const commercialResults =
    counts.recommendations + counts.overBudget + counts.unavailable;
  const completed = commercialResults + counts.technicalFailures;
  return {
    ...counts,
    fpsCoverage: rate(measured, games),
    commercialResults,
    coverageRate: rate(counts.recommendations, commercialResults),
    exitRate: rate(counts.exits, shown),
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
  countInteractions(counts, attempt);
  countModalities(counts, attempt, now);
  countGamingCoverage(counts, attempt);
  countPersonalization(counts, attempt);
  for (const reason of guidedExitDiagnosticSchema.options) {
    counts.exitDiagnostics[reason] += attempt.exitDiagnostics[reason] ?? 0;
  }
}
function countInteractions(counts: Totals, attempt: Attempt) {
  if (attempt.parts.visited || attempt.desktop.visited) counts.shown++;
  if (attempt.parts.exited || attempt.desktop.exited) counts.exits++;
  if (attempt.parts.opened || attempt.desktop.opened) counts.workbench++;
  if (attempt.parts.cancelled || attempt.desktop.cancelled)
    counts.cancellations++;
}
function countModalities(counts: Totals, attempt: Attempt, now: number) {
  if (attempt.preference === "compare") counts.comparePreferences++;
  if (attempt.comparison) counts.comparisons++;
  for (const mode of ["desktop", "parts"] as const) {
    const path = attempt[mode];
    const bucket = counts[mode];
    if (attempt.preference === mode) bucket.preferences++;
    const outcome = attempt.outcomes?.[mode];
    if (outcome)
      bucket[outcome === "error" ? "errors" : statusCounts[outcome]]++;
    bucket.switches += path.switches;
    bucket.exits += Number(!!path.exited);
    bucket.workbench += Number(!!path.opened);
    bucket.cancellations += Number(!!path.cancelled);
    if (abandoned(attempt, mode, now)) bucket.abandoned++;
  }
}

function abandoned(attempt: Attempt, mode: "desktop" | "parts", now: number) {
  if (attempt.status === "interrupted") return attempt.preference === mode;
  const path = attempt[mode];
  return (
    attempt.outcomes &&
    path.visited &&
    !path.exited &&
    !path.opened &&
    !canRecover(attempt.startedAt, now)
  );
}
export function profileKey(profile: Profile): ProfileKey {
  return "workload" in profile
    ? profile.workload
    : `${profile.game}:${profile.priority}`;
}

function countsFor(profiles: ProfileCounts, key: ProfileKey) {
  const existing = profiles.get(key);
  if (existing) return existing;
  const counts = emptyCounts();
  profiles.set(key, counts);
  return counts;
}

function countGamingCoverage(counts: Totals, attempt: Attempt) {
  if ("game" in attempt && attempt.status === "recommended") counts.games++;
  if (attempt.measured) counts.measured++;
  if (attempt.band)
    addBand(counts, attempt.band, {
      shown: 1,
      measured: attempt.measured ? 1 : 0,
    });
}

function countPersonalization(counts: Totals, attempt: Attempt) {
  if (attempt.increased) counts.costIncreases++;
  if (attempt.decreased) counts.costDecreases++;
  if (attempt.roles) {
    counts.customizations++;
    for (const role of modelSchema.shape.role.options)
      if (attempt.roles[role])
        counts.roles[role] = (counts.roles[role] ?? 0) + 1;
  }
}

function addBand(
  total: Totals,
  band: keyof Totals["fpsByPrice"],
  value: { shown: number; measured: number },
) {
  const bucket = total.fpsByPrice[band] ?? { shown: 0, measured: 0 };
  bucket.shown += value.shown;
  bucket.measured += value.measured;
  total.fpsByPrice[band] = bucket;
}

function addCounts(total: Totals, counts: Totals) {
  for (const band of priceBandSchema.options) {
    const value = counts.fpsByPrice[band];
    if (value) addBand(total, band, value);
  }
  for (const key of modalityCountKeys) {
    total.desktop[key] += counts.desktop[key];
    total.parts[key] += counts.parts[key];
  }
  total.shown += counts.shown;
  total.games += counts.games;
  total.measured += counts.measured;
  for (const role of modelSchema.shape.role.options) {
    const value = counts.roles[role];
    if (value) total.roles[role] = (total.roles[role] ?? 0) + value;
  }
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
  const byProfile = new Map<ProfileKey, Totals>();

  for (const attempt of attempts.values()) {
    if (includesDay(attempt.day)) countAttempt(byProfile, attempt, timestamp);
  }
  for (const [day, profiles] of aggregates) {
    if (!includesDay(day)) continue;
    for (const [key, counts] of profiles)
      addCounts(countsFor(byProfile, key), counts);
  }

  const total = emptyCounts();
  const profiles = metricProfiles.map((profile) => {
    const counts = countsFor(byProfile, profileKey(profile));
    addCounts(total, counts);
    const { fpsCoverage, fpsByPrice, ...rates } = withRates(counts);
    return "game" in profile
      ? { ...profile, ...rates, fpsCoverage, fpsByPrice }
      : { ...profile, ...rates };
  });
  return { period, total: withRates(total), profiles };
}

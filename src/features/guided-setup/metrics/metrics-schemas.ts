import { z } from "zod";
import {
  gameSchema,
  modelSchema,
  prioritySchema,
  studyWorkProfileSchema,
} from "@/features/catalog/schemas";
import {
  purchaseModalitySchema,
  purchasePreferenceSchema,
} from "@/features/recommendations/modality-schemas";
import { guidedReconfirmationChangeSchema } from "../reconfirmation/reconfirmation-schemas";
import { guidedSubmissionSchema } from "../schemas";

export const guidedMetricsPeriodSchema = z.enum([
  "today",
  "week",
  "month",
  "all",
]);
export type GuidedMetricsPeriod = z.infer<typeof guidedMetricsPeriodSchema>;

export const guidedExitDiagnosticSchema = z.enum([
  ...guidedReconfirmationChangeSchema.shape.reason.options,
  "tower-replaced",
  "over-budget",
  "unavailable",
  "popup",
  "reconfirmation",
]);

export const priceBandSchema = z.enum([
  "up-to-3k",
  "up-to-4k",
  "up-to-5k",
  "above-5k",
]);
const profileShape = { game: gameSchema, priority: prioritySchema };
export const metricProfiles = [
  ...gameSchema.options.flatMap((game) =>
    prioritySchema.options.map((priority) => ({ game, priority })),
  ),
  ...studyWorkProfileSchema.shape.workload.options.map((workload) => ({
    purpose: "study-work" as const,
    workload,
  })),
];
const attemptId = guidedSubmissionSchema.shape.attemptId;
const outcome = z.enum(["recommended", "over-budget", "unavailable", "error"]);
const modality = purchaseModalitySchema.optional();
const started = z.strictObject({
  type: z.literal("started"),
  attemptId,
  preference: purchasePreferenceSchema.optional(),
  confirmedAt: z.iso.datetime().optional(),
});
export const guidedMetricsEventSchema = z.union([
  started.extend(profileShape),
  started.extend(studyWorkProfileSchema.shape),
  z.strictObject({
    type: z.literal("presented"),
    attemptId,
    measured: z.literal(true).optional(),
    band: priceBandSchema.optional(),
    result: outcome,
    displayed: modality,
    outcomes: z.record(purchaseModalitySchema, outcome).optional(),
    comparison: z.literal(true).optional(),
  }),
  z.strictObject({
    type: z.literal("switched"),
    attemptId,
    modality: purchaseModalitySchema,
  }),
  z.strictObject({ type: z.literal("cancelled"), modality, attemptId }),
  z.strictObject({ type: z.literal("opened"), modality, attemptId }),
  z.strictObject({
    type: z.literal("customized"),
    attemptId,
    role: modelSchema.shape.role,
    cost: z.enum(["higher", "lower", "equal"]).optional(),
  }),
  z.strictObject({ type: z.literal("interrupted"), attemptId }),
  z.strictObject({ type: z.literal("exited"), attemptId, modality }),
  z.strictObject({
    type: z.literal("blocked"),
    modality,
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
  comparePreferences: countSchema,
  comparisons: countSchema,
  recommendations: countSchema,
  overBudget: countSchema,
  unavailable: countSchema,
  interrupted: countSchema,
  processing: countSchema,
  recoverableErrors: countSchema,
  technicalFailures: countSchema,
  exits: countSchema,
  workbench: countSchema,
  cancellations: countSchema,
  customizations: countSchema,
  costIncreases: countSchema,
  costDecreases: countSchema,
});
const modalityCounts = z.strictObject({
  preferences: countSchema,
  recommendations: countSchema,
  overBudget: countSchema,
  unavailable: countSchema,
  errors: countSchema,
  switches: countSchema,
  exits: countSchema,
  abandoned: countSchema,
  workbench: countSchema,
  cancellations: countSchema,
});
export function emptyModality() {
  return {
    preferences: 0,
    recommendations: 0,
    overBudget: 0,
    unavailable: 0,
    errors: 0,
    switches: 0,
    exits: 0,
    abandoned: 0,
    workbench: 0,
    cancellations: 0,
  };
}
export const modalityCountKeys = modalityCounts.keyof().options;
const countsSchema = numericCountsSchema.extend({
  desktop: modalityCounts,
  parts: modalityCounts,
  roles: z.partialRecord(modelSchema.shape.role, countSchema),
  exitDiagnostics: z.record(guidedExitDiagnosticSchema, countSchema),
});
const countsAndRatesSchema = countsSchema.extend({
  commercialResults: countSchema,
  coverageRate: rateSchema,
  exitRate: rateSchema,
  technicalFailureRate: rateSchema,
});
const gamingRates = countsAndRatesSchema.extend({
  fpsCoverage: rateSchema,
  fpsByPrice: z.partialRecord(
    priceBandSchema,
    z.strictObject({ shown: countSchema, measured: countSchema }),
  ),
});
export const guidedMetricsSummarySchema = z.strictObject({
  period: guidedMetricsPeriodSchema,
  total: gamingRates,
  profiles: z
    .array(
      z.union([
        gamingRates.extend(profileShape),
        countsAndRatesSchema.extend(studyWorkProfileSchema.shape),
      ]),
    )
    .length(metricProfiles.length),
});
export type GuidedMetricsSummary = z.infer<typeof guidedMetricsSummarySchema>;

export type Counts = z.infer<typeof countsSchema>;
export type Started = Extract<GuidedMetricsEvent, { type: "started" }>;
export type Profile = (typeof metricProfiles)[number];
export function metricProfile(input: Profile): Profile {
  return "workload" in input
    ? { purpose: input.purpose, workload: input.workload }
    : { game: input.game, priority: input.priority };
}
export type ProfileKey =
  | `${z.infer<typeof gameSchema>}:${z.infer<typeof prioritySchema>}`
  | z.infer<typeof studyWorkProfileSchema>["workload"];

export const countKeys = numericCountsSchema.keyof().options;

export function costChange(difference?: number) {
  if (difference === undefined) return;
  if (difference === 0) return "equal";
  return difference > 0 ? "higher" : "lower";
}

export function priceBand(totalCents: number) {
  if (totalCents <= 300_000) return "up-to-3k" as const;
  if (totalCents <= 400_000) return "up-to-4k" as const;
  if (totalCents <= 500_000) return "up-to-5k" as const;
  return "above-5k" as const;
}

import { z } from "zod";
import {
  gameSchema,
  prioritySchema,
  studyWorkProfileSchema,
} from "@/features/catalog/schemas";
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
const started = z.strictObject({
  type: z.literal("started"),
  attemptId,
  confirmedAt: z.iso.datetime().optional(),
});
export const guidedMetricsEventSchema = z.union([
  started.extend(profileShape),
  started.extend(studyWorkProfileSchema.shape),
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
  profiles: z
    .array(
      z.union([
        countsAndRatesSchema.extend(profileShape),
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

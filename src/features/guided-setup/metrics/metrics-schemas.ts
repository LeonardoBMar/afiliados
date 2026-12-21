import { z } from "zod";
import { gameSchema, prioritySchema } from "@/features/catalog/schemas";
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

export type Counts = z.infer<typeof countsSchema>;
export type Started = Extract<GuidedMetricsEvent, { type: "started" }>;
export type Profile = Pick<Started, "game" | "priority">;
export type ProfileKey = `${Profile["game"]}:${Profile["priority"]}`;

export const countKeys = numericCountsSchema.keyof().options;

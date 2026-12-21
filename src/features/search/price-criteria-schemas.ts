import { z } from "zod";
import { centsSchema } from "@/lib/brl-budget";
export const queryCriteriaInputSchema = z.string();

export const priceCeilingCriterionSchema = z
  .strictObject({
    maxPriceCents: centsSchema,
    matchedText: z.string().min(1),
    start: z.int().nonnegative(),
    end: z.int().positive(),
  })
  .refine(
    (c) => c.end > c.start && c.matchedText.length === c.end - c.start,
    "As posições do trecho reconhecido devem corresponder ao texto capturado.",
  );
export type PriceCeilingCriterion = z.infer<typeof priceCeilingCriterionSchema>;

function matchesSpanInQuery(query: string, criterion: PriceCeilingCriterion) {
  return (
    criterion.end <= query.length &&
    query.slice(criterion.start, criterion.end) === criterion.matchedText
  );
}

export const queryPriceCeilingResultSchema = z
  .strictObject({
    originalQuery: z.string(),
    remainingQuery: z.string(),
    priceCeiling: priceCeilingCriterionSchema.nullable(),
  })
  .superRefine((result, ctx) => {
    if (result.priceCeiling === null) {
      if (result.remainingQuery !== result.originalQuery) {
        ctx.addIssue({
          code: "custom",
          path: ["remainingQuery"],
          message:
            "Sem teto reconhecido, a consulta restante deve preservar a original.",
        });
      }
      return;
    }
    if (!matchesSpanInQuery(result.originalQuery, result.priceCeiling)) {
      ctx.addIssue({
        code: "custom",
        path: ["priceCeiling"],
        message:
          "O trecho reconhecido deve existir nas posições informadas da consulta original.",
      });
    }
  });
export type QueryPriceCeilingResult = z.infer<
  typeof queryPriceCeilingResultSchema
>;

export const removalInputSchema = z
  .strictObject({
    query: queryCriteriaInputSchema,
    criterion: priceCeilingCriterionSchema,
  })
  .refine(
    ({ query, criterion }) => matchesSpanInQuery(query, criterion),
    "O critério informado não corresponde ao trecho da consulta original.",
  );

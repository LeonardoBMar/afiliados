import {
  gameSchema,
  prioritySchema,
  studyWorkProfileSchema,
} from "@/features/catalog/schemas";
import { readDecimalBudget } from "@/lib/brl-budget";
import type {
  GamingGuidedRequest,
  GuidedRequest,
} from "@/features/catalog/schemas";

export type GuidedAnswers = Partial<
  Pick<GamingGuidedRequest, "game" | "priority" | "budgetCents"> & {
    purpose: GuidedRequest["purpose"];
    workload: Extract<GuidedRequest, { purpose: "study-work" }>["workload"];
  }
>;

export function readGuidedAnswers(params: URLSearchParams): GuidedAnswers {
  const budgetCents = readDecimalBudget(singleValue(params, "orcamento"));
  const budget = budgetCents === undefined ? {} : { budgetCents };
  if (params.has("uso") || params.has("perfil")) {
    if (
      singleValue(params, "uso") !== "estudo" ||
      params.has("jogo") ||
      params.has("prioridade")
    )
      return budget;
    const workload = studyWorkProfileSchema.shape.workload.safeParse(
      singleValue(params, "perfil"),
    );
    return {
      purpose: "study-work",
      ...(workload.success && { workload: workload.data }),
      ...budget,
    };
  }
  const game = gameSchema.safeParse(singleValue(params, "jogo")).data;
  const priority = prioritySchema.safeParse(
    singleValue(params, "prioridade"),
  ).data;
  return { ...budget, ...(game && { game }), ...(priority && { priority }) };
}

function singleValue(params: URLSearchParams, name: string) {
  const values = params.getAll(name);
  return values.length === 1 ? values[0] : undefined;
}

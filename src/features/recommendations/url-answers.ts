import { gameSchema, prioritySchema } from "@/features/catalog/schemas";
import { readDecimalBudget } from "@/lib/brl-budget";
import type { GamingGuidedRequest } from "@/features/catalog/schemas";

export type GuidedAnswers = Partial<
  Pick<GamingGuidedRequest, "game" | "priority" | "budgetCents">
>;

export function readGuidedAnswers(params: URLSearchParams): GuidedAnswers {
  const game = gameSchema.safeParse(singleValue(params, "jogo")).data;
  const priority = prioritySchema.safeParse(
    singleValue(params, "prioridade"),
  ).data;
  const budgetCents = readDecimalBudget(singleValue(params, "orcamento"));

  return {
    ...(game !== undefined && { game }),
    ...(priority !== undefined && { priority }),
    ...(budgetCents !== undefined && { budgetCents }),
  };
}

function singleValue(params: URLSearchParams, name: string) {
  const values = params.getAll(name);
  return values.length === 1 ? values[0] : undefined;
}

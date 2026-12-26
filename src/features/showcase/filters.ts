import { defaultGamingProfile } from "@/features/catalog/schemas";
import { readGuidedAnswers } from "@/features/recommendations/url-answers";
import { formatDecimalBudget } from "@/lib/brl-budget";
import type { ShowcaseFilters } from "./schemas";

export const defaultShowcaseFilters: ShowcaseFilters = defaultGamingProfile;

export function readShowcaseFilters(params: URLSearchParams): ShowcaseFilters {
  const { game, priority, budgetCents } = readGuidedAnswers(params);
  return {
    ...defaultShowcaseFilters,
    ...(game && { game }),
    ...(priority && { priority }),
    ...(budgetCents !== undefined && { budgetCents }),
  };
}

function setBudget(params: URLSearchParams, budgetCents: number | undefined) {
  if (budgetCents !== undefined)
    params.set("orcamento", formatDecimalBudget(budgetCents));
}

export function writeShowcaseFilters(
  filters: ShowcaseFilters,
  current = new URLSearchParams(),
) {
  const params = new URLSearchParams(current);
  params.delete("uso");
  params.delete("perfil");
  params.delete("jogo");
  params.delete("prioridade");
  params.delete("orcamento");

  if (filters.game !== defaultShowcaseFilters.game)
    params.set("jogo", filters.game);
  if (filters.priority !== defaultShowcaseFilters.priority)
    params.set("prioridade", filters.priority);
  setBudget(params, filters.budgetCents);
  return params;
}

export function guidedReviewHref(filters: ShowcaseFilters) {
  const params = new URLSearchParams({
    jogo: filters.game,
    prioridade: filters.priority,
  });
  setBudget(params, filters.budgetCents);
  return `/modo-guiado?${params}`;
}

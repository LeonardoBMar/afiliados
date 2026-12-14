import { formatDecimalBudget } from "../../lib/brl-budget";
import { readGuidedAnswers } from "../recommendations/url-answers";
import type { ShowcaseFilters } from "./schemas";

export const defaultShowcaseFilters: ShowcaseFilters = {
  game: "cs2",
  priority: "fluidez",
  resolution: "1080p",
};

export function readShowcaseFilters(params: URLSearchParams): ShowcaseFilters {
  return {
    ...defaultShowcaseFilters,
    ...readGuidedAnswers(params),
  };
}

export function writeShowcaseFilters(
  filters: ShowcaseFilters,
  current = new URLSearchParams(),
) {
  const params = new URLSearchParams(current);
  params.delete("jogo");
  params.delete("prioridade");
  params.delete("orcamento");

  if (filters.game !== defaultShowcaseFilters.game)
    params.set("jogo", filters.game);
  if (filters.priority !== defaultShowcaseFilters.priority)
    params.set("prioridade", filters.priority);
  if (filters.budgetCents !== undefined)
    params.set("orcamento", formatDecimalBudget(filters.budgetCents));
  return params;
}

export function guidedReviewHref(filters: ShowcaseFilters) {
  const params = new URLSearchParams({
    jogo: filters.game,
    prioridade: filters.priority,
  });
  if (filters.budgetCents !== undefined)
    params.set("orcamento", formatDecimalBudget(filters.budgetCents));
  return `/modo-guiado?${params}`;
}

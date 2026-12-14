import { centsSchema, gameSchema, prioritySchema } from "../catalog/schemas";
import type { ShowcaseFilters } from "./schemas";

export const defaultShowcaseFilters: ShowcaseFilters = {
  game: "cs2",
  priority: "fluidez",
  resolution: "1080p",
};

export function readShowcaseFilters(params: URLSearchParams): ShowcaseFilters {
  const game = gameSchema.safeParse(singleValue(params, "jogo"));
  const priority = prioritySchema.safeParse(singleValue(params, "prioridade"));
  const budgetCents = parseBudget(singleValue(params, "orcamento") ?? "");

  return {
    game: game.data ?? defaultShowcaseFilters.game,
    priority: priority.data ?? defaultShowcaseFilters.priority,
    resolution: "1080p",
    ...(budgetCents !== undefined && { budgetCents }),
  };
}

function singleValue(params: URLSearchParams, name: string) {
  const values = params.getAll(name);
  return values.length === 1 ? values[0] : undefined;
}

function parseBudget(value: string) {
  const [whole, fraction = ""] = value.split(".");
  if (!whole || !/^\d+(?:\.\d{1,2})?$/.test(value)) return undefined;
  return centsSchema.safeParse(Number(whole + fraction.padEnd(2, "0"))).data;
}

function budgetAsReais(cents: number) {
  const digits = String(cents).padStart(3, "0");
  const whole = digits.slice(0, -2);
  const fraction = digits.slice(-2).replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole;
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
    params.set("orcamento", budgetAsReais(filters.budgetCents));
  return params;
}

export function readCustomBudget(input: string) {
  const value = input.trim();
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(value))
    return undefined;
  return parseBudget(value.replaceAll(".", "").replace(",", "."));
}

export function formatCustomBudget(cents: number) {
  return budgetAsReais(cents).replace(".", ",");
}

export function guidedReviewHref(filters: ShowcaseFilters) {
  const query = writeShowcaseFilters(filters).toString();
  return query ? `/modo-guiado?${query}` : "/modo-guiado";
}

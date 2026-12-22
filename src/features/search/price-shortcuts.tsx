"use client";
import { useState } from "react";
import { formatBrlBudget, readBrlBudget } from "@/lib/brl-budget";
import { FilterGroup } from "./filter-group";
import { filterParams, listUrl } from "./navigation";
import type { CommercialFilters } from "./result-schemas";
type PriceShortcutsProps = {
  term: string;
  category?: string;
  price?: number;
  filters: CommercialFilters;
};
type PriceRangeProps = {
  filters: CommercialFilters;
  query: string;
  ceiling: number;
  price?: number;
};
export function PriceShortcuts({
  term,
  category,
  price,
  filters,
}: PriceShortcutsProps) {
  const range = filters.minPriceCents;
  return (
    <FilterGroup id="preco" label="Faixa de preço">
      <PriceRange
        key={[term, filters.minPriceCents, filters.maxPriceCents, price].join(
          ":",
        )}
        filters={filters}
        query={term}
        ceiling={Math.max(...limits(category))}
        price={price}
      />
      <div className="grid grid-cols-2 gap-2">
        {[0, ...limits(category)].map((amount) => {
          const query = term;
          return (
            query.length <= 160 && (
              <a
                key={amount}
                href={`${listUrl(query, {
                  ...filters,
                  minPriceCents: undefined,
                  maxPriceCents: amount ? amount * 100 : undefined,
                })}#filtro-preco`}
                aria-current={
                  (!range &&
                    (filters.maxPriceCents ?? price ?? 0) === amount * 100) ||
                  undefined
                }
                className="flex min-h-9 items-center justify-end rounded-control border border-outline-variant bg-surface px-2 text-right font-mono text-mono-xs text-on-surface-variant tabular-nums hover:border-outline-control aria-current:border-primary aria-current:bg-surface-container-high aria-current:text-on-surface"
              >
                {amount
                  ? `Até R$ ${amount.toLocaleString("pt-BR")}`
                  : "Qualquer valor"}
              </a>
            )
          );
        })}
      </div>
    </FilterGroup>
  );
}
function PriceRange({ filters, query, ceiling, price }: PriceRangeProps) {
  const [low, setLow] = useState(() =>
    filters.minPriceCents ? formatBrlBudget(filters.minPriceCents) : "",
  );
  const max = filters.maxPriceCents ?? price;
  const [high, setHigh] = useState(() => (max ? formatBrlBudget(max) : ""));
  return (
    <form
      action="/busca#filtro-preco"
      className="grid grid-cols-2 gap-2 text-label-sm"
    >
      {Array.from(
        filterParams({
          ...filters,
          minPriceCents: undefined,
          maxPriceCents: undefined,
        }),
        ([name, value]) => (
          <input
            key={`${name}:${value}`}
            type="hidden"
            name={name}
            value={value}
          />
        ),
      )}
      <input type="hidden" name="q" value={query} />
      {(["precoMin", "precoMax"] as const).map((name) => {
        const minimum = name === "precoMin";
        const value = minimum ? low : high;
        const set = minimum ? setLow : setHigh;
        const slider = Math.min(
          ceiling,
          (readBrlBudget(value) ?? (minimum ? 0 : ceiling * 100)) / 100,
        );
        return (
          <div key={name}>
            <label>
              {name === "precoMin" ? "Mínimo" : "Máximo"} (R$)
              <input
                name={name}
                inputMode="decimal"
                className="mt-1 min-h-9 w-full rounded-control border border-outline-control bg-surface px-2 text-right font-mono tabular-nums"
                value={value}
                onChange={(event) => set(event.currentTarget.value)}
              />
            </label>
            <input
              type="range"
              className="mt-2 h-7 w-full accent-primary"
              min={minimum ? 0 : 1}
              max={ceiling}
              aria-label={minimum ? "Preço mínimo" : "Preço máximo"}
              aria-valuetext={
                slider ? `R$ ${slider.toLocaleString("pt-BR")}` : "Sem limite"
              }
              value={slider}
              onChange={(event) =>
                set(
                  event.currentTarget.value === "0"
                    ? ""
                    : event.currentTarget.value,
                )
              }
            />
          </div>
        );
      })}
      <button
        type="submit"
        className="col-span-2 min-h-9 rounded-control bg-primary text-on-primary"
      >
        Aplicar faixa
      </button>
    </form>
  );
}
function limits(category?: string) {
  switch (category) {
    case "mouse":
      return [100, 200, 400];
    case "placa-de-video":
    case "graphics":
      return [1500, 2500, 4000];
    case "computador":
      return [3000, 5000, 8000];
    default:
      return [300, 1000, 5000];
  }
}

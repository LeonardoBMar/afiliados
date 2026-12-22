"use client";
import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import {
  brlBudgetErrors,
  formatBrlBudget,
  parseBrlBudget,
} from "@/lib/brl-budget";
import { focusAndScroll } from "@/lib/focus";
import { formatBrlFromCents } from "@/lib/format-currency";
import { FilterGroup } from "./filter-group";
import { filterParams, listUrl } from "./navigation";
import { commercialSchema } from "./result-schemas";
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
type PriceFieldProps = {
  name: "precoMin" | "precoMax";
  hint: string;
  value: string;
  cents?: number;
  error?: string;
  ceiling: number;
  onChange: (value: string) => void;
};
export function PriceShortcuts({
  term,
  category,
  price,
  filters,
}: PriceShortcutsProps) {
  const shortcuts = limits(category).map((amount) => amount * 100);
  return (
    <FilterGroup id="preco" label="Faixa de preço">
      <PriceRange
        key={[term, filters.minPriceCents, filters.maxPriceCents, price].join(
          ":",
        )}
        filters={filters}
        query={term}
        ceiling={Math.max(...shortcuts)}
        price={price}
      />
      <div className="grid grid-cols-2 gap-2">
        {term.length <= 160 &&
          [0, ...shortcuts].map((cents) => (
            <a
              key={cents}
              href={`${listUrl(term, {
                ...filters,
                minPriceCents: undefined,
                maxPriceCents: cents > 0 ? cents : undefined,
              })}#filtro-preco`}
              aria-current={
                (filters.minPriceCents === undefined &&
                  (filters.maxPriceCents ?? price ?? 0) === cents) ||
                undefined
              }
              className="flex min-h-9 items-center justify-end rounded-control border border-outline-variant bg-surface px-2 text-right font-mono text-mono-xs text-on-surface-variant tabular-nums hover:border-outline-control aria-current:border-primary aria-current:bg-surface-container-high aria-current:text-on-surface"
            >
              {cents > 0
                ? `Até ${formatBrlFromCents(cents).replace(/,00$/, "")}`
                : "Qualquer valor"}
            </a>
          ))}
      </div>
    </FilterGroup>
  );
}
function PriceRange({ filters, query, ceiling, price }: PriceRangeProps) {
  const { minPriceCents, maxPriceCents = price, ...rest } = filters;
  const [low, setLow] = useState(() =>
    minPriceCents === undefined ? "" : formatBrlBudget(minPriceCents),
  );
  const [high, setHigh] = useState(() =>
    maxPriceCents === undefined ? "" : formatBrlBudget(maxPriceCents),
  );
  const hint = useId();
  const [submitted, setSubmitted] = useState(false);
  const min = optionalPrice(low);
  const upper = optionalPrice(high);
  const ordered = commercialSchema.safeParse({
    minPriceCents: min.cents,
    maxPriceCents: upper.cents,
  }).success;
  const maxError = ordered
    ? upper.error
    : "O máximo deve ser maior ou igual ao mínimo.";
  return (
    <form
      onSubmit={(event) => {
        if (!min.error && !maxError) return;
        event.preventDefault();
        event.stopPropagation();
        setSubmitted(true);
        const field = event.currentTarget.elements.namedItem(
          min.error ? "precoMin" : "precoMax",
        );
        if (field instanceof HTMLInputElement) focusAndScroll(field, "center");
      }}
      action="/busca#filtro-preco"
      className="grid grid-cols-2 gap-2 text-label-sm"
    >
      {Array.from(filterParams(rest), ([name, value]) => (
        <input
          key={`${name}:${value}`}
          type="hidden"
          name={name}
          value={value}
        />
      ))}
      <input type="hidden" name="q" value={query} />
      <p id={hint} className="col-span-2 text-body-sm text-on-surface-variant">
        Limites opcionais em reais. Use vírgula para centavos.
      </p>
      <PriceField
        name="precoMin"
        hint={hint}
        value={low}
        cents={min.cents}
        error={submitted ? min.error : undefined}
        ceiling={ceiling}
        onChange={setLow}
      />
      <PriceField
        name="precoMax"
        hint={hint}
        value={high}
        cents={upper.cents}
        error={submitted ? maxError : undefined}
        ceiling={ceiling}
        onChange={setHigh}
      />
      <button
        type="submit"
        className="col-span-2 min-h-9 rounded-control bg-primary text-on-primary"
      >
        Aplicar faixa
      </button>
    </form>
  );
}
function PriceField({
  name,
  hint,
  value,
  cents,
  error,
  ceiling,
  onChange,
}: PriceFieldProps) {
  const minimum = name === "precoMin";
  const position = cents ?? (minimum ? 0 : ceiling);
  const outside = position > ceiling;
  const missing = value === "" ? "Sem limite" : "Valor inválido";
  const amount = cents === undefined ? missing : formatBrlFromCents(cents);
  return (
    <div className="row-span-3 grid min-w-0 grid-rows-subgrid gap-y-0">
      <Input
        className="[&_input]:scroll-mb-10 [&_input]:text-right [&_input]:font-mono [&_input]:tabular-nums"
        name={name}
        label={minimum ? "Mínimo (R$)" : "Máximo (R$)"}
        aria-describedby={hint}
        error={error}
        inputMode="decimal"
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
      <input
        type="range"
        className="mt-2 h-7 w-full accent-primary"
        min={minimum ? 0 : 1}
        max={ceiling}
        aria-label={minimum ? "Preço mínimo" : "Preço máximo"}
        aria-valuetext={outside ? `${amount} (fora da escala)` : amount}
        value={Math.min(ceiling, position)}
        onChange={(event) => {
          const next = event.currentTarget.valueAsNumber;
          onChange(next === 0 ? "" : formatBrlBudget(next));
        }}
      />
      {outside && (
        <p className="text-body-sm text-on-surface-variant">
          A barra vai até {formatBrlFromCents(ceiling)}. O valor digitado será
          usado.
        </p>
      )}
    </div>
  );
}
function optionalPrice(value: string) {
  if (value === "") return {};
  const { cents, error } = parseBrlBudget(value);
  return { cents, error: error ? brlBudgetErrors[error] : undefined };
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

import { formatBrlBudget } from "@/lib/brl-budget";
import { filterParams, listUrl } from "./navigation";
import type { CommercialFilters } from "./result-schemas";
export function PriceShortcuts({
  term,
  query,
  price,
  filters,
}: {
  term: string;
  query: string;
  price?: number;
  filters: CommercialFilters;
}) {
  const range = filters.minPriceCents || filters.maxPriceCents;
  return (
    <div className="grid gap-3 p-5">
      <h3
        id="filtro-preco"
        tabIndex={-1}
        className="scroll-mt-24 text-title-md"
      >
        Faixa de preço
      </h3>
      <PriceRange filters={filters} query={query} />
      <div className="grid grid-cols-2 gap-2">
        {[0, 300, 1000, 5000].map((amount) => {
          const query = [term, amount ? "até " + amount : ""].join(" ").trim();
          return (
            query.length <= 160 && (
              <a
                key={amount}
                href={
                  listUrl(query, {
                    ...filters,
                    minPriceCents: undefined,
                    maxPriceCents: undefined,
                  }) + "#filtro-preco"
                }
                aria-current={
                  (!range && (price ?? 0) === amount * 100) || undefined
                }
                className="flex min-h-9 items-center justify-end rounded-control border border-outline-variant bg-surface px-2 text-right font-mono text-mono-xs text-on-surface-variant tabular-nums hover:border-outline-control aria-current:border-primary aria-current:bg-surface-container-high aria-current:text-on-surface"
              >
                {amount
                  ? "Até R$ " + amount.toLocaleString("pt-BR")
                  : "Qualquer valor"}
              </a>
            )
          );
        })}
      </div>
    </div>
  );
}
function PriceRange({
  filters,
  query,
}: {
  filters: CommercialFilters;
  query: string;
}) {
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
          <input key={name + value} type="hidden" name={name} value={value} />
        ),
      )}
      <input type="hidden" name="q" value={query} />
      {(["precoMin", "precoMax"] as const).map((name) => {
        const value =
          name === "precoMin" ? filters.minPriceCents : filters.maxPriceCents;
        return (
          <label key={name}>
            {name === "precoMin" ? "Mínimo" : "Máximo"} (R$)
            <input
              name={name}
              inputMode="decimal"
              className="mt-1 min-h-9 w-full rounded-control border border-outline-control bg-surface px-2 text-right font-mono tabular-nums"
              defaultValue={value ? formatBrlBudget(value) : ""}
            />
          </label>
        );
      })}
      <button className="col-span-2 min-h-9 rounded-control bg-primary text-on-primary">
        Aplicar faixa
      </button>
    </form>
  );
}

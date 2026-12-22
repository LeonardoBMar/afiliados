"use client";
import {
  ChevronDown,
  Circle,
  Cpu,
  Diamond,
  Eye,
  Hexagon,
  Layers,
  SlidersHorizontal,
  Square,
  Triangle,
  X,
  Zap,
} from "lucide-react";
import { useState } from "react";
import { categoryLabels } from "@/features/catalog/category-labels";
import { formatBrlBudget } from "@/lib/brl-budget";
import { formatBrlFromCents } from "@/lib/format-currency";
import { groupLabels, optionLabel } from "./facet-labels";
import { facetLink } from "./facet-links";
import { recognizedFacets } from "./facets";
import { FilterFocus } from "./filter-focus";
import { FilterGroup } from "./filter-group";
import { MobileFilters } from "./mobile-filters";
import { listUrl } from "./navigation";
import { PriceShortcuts } from "./price-shortcuts";
import { facetKeys, kinds } from "./result-schemas";
import { removeSearchCriterion } from "./search-query";
import { clearFilters } from "./selection";
import type { FacetKey } from "./result-schemas";
import type { CommercialFilters, FilterPreview } from "./result-schemas";
import type { SearchCriteria } from "./search-query";
type StoreId = FilterPreview["stores"][number]["id"];
const icons: Record<string, typeof Cpu> = {
  AMD: Triangle,
  Arc: Circle,
  Atlas: Layers,
  Axis: Square,
  Flux: Zap,
  NVIDIA: Eye,
  Nova: Diamond,
  Quartz: Hexagon,
  Vector: ChevronDown,
};
const pill =
  "inline-flex min-h-8 items-center justify-center rounded-full border border-outline-variant bg-surface px-3 text-label-sm text-on-surface-variant hover:border-outline-control hover:text-on-surface aria-current:bg-primary aria-current:text-on-primary";
type SearchPanelProps = { initial: FilterPreview };
export function SearchPanel({ initial }: SearchPanelProps) {
  return (
    <aside
      aria-label="Filtros de busca"
      className="min-w-0 self-start rounded-lg border border-outline-variant bg-surface-container-low inset-shadow-specular lg:sticky lg:top-28 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:max-h-search-panel lg:overflow-auto"
    >
      <FilterFocus />
      <MobileFilters
        initial={initial}
        controls={(result, mobile) => (
          <Controls result={result} mobile={mobile} />
        )}
      />
    </aside>
  );
}
function StoreFilters({
  result: { query, filters, stores, storeCounts, stockCount },
}: {
  result: FilterPreview;
}) {
  const button =
    "inline-flex min-h-8 items-center rounded-control border border-outline-variant bg-surface px-3 text-label-sm text-on-surface-variant hover:border-outline-control aria-current:bg-primary aria-current:text-on-primary";
  return (
    <FilterGroup id="lojas" label="Lojas">
      <div className="flex flex-wrap gap-2">
        <a
          href={`${listUrl(query, { ...filters, stores: undefined })}#filtro-lojas`}
          aria-current={!filters.stores?.length || undefined}
          className={button}
        >
          Todas as lojas
        </a>
        {stores.map(({ id, name }) => (
          <a
            key={id}
            href={`${listUrl(query, toggleStore(filters, id))}#filtro-lojas`}

            aria-current={filters.stores?.includes(id) || undefined}
            className={button}
          >
            {name} <span className="ml-1">{storeCounts[id] ?? 0}</span>
          </a>
        ))}
      </div>
      <a
        className={`${button} w-fit`}
        href={`${listUrl(query, {
          ...filters,
          inStock: !filters.inStock,
        })}#filtro-lojas`}

        aria-current={filters.inStock || undefined}
      >
        Em estoque <span className="ml-1">{stockCount}</span>
      </a>
    </FilterGroup>
  );
}
function FacetGroup({
  result,
  group,
}: {
  result: FilterPreview;
  group: FacetKey;
}) {
  const counts = result.counts[group] ?? {};
  const brand = group === "marca";
  const values = facetValues(group, counts);
  const [all, setAll] = useState(false);
  const [term, setTerm] = useState("");
  if (!values.length) return null;
  const visible = brand ? shownBrands(values, all, term, result) : values;
  return (
    <FilterGroup id={group} label={groupLabels[group]}>
      {brand && values.length > 9 && (
        <>
          <button
            type="button"
            aria-expanded={all}
            className="min-h-8 text-left text-label-sm underline"
            onClick={() => setAll(!all)}
          >
            {all ? "Ver menos" : "Ver todas"}
          </button>
          {all && (
            <input
              type="search"
              aria-label="Pesquisar marcas"
              placeholder="Pesquisar marcas"
              className="min-h-10 w-full rounded-control border border-outline-control bg-surface px-2"
              value={term}
              onChange={(event) => setTerm(event.currentTarget.value)}
            />
          )}
        </>
      )}
      {visible.length === 0 && <p role="status">Nenhuma marca encontrada.</p>}
      <div
        className={brand ? "grid grid-cols-3 gap-2" : "flex flex-wrap gap-2"}
      >
        {visible.map((value) => {
          const Icon = brandIcon(value);
          const label = optionLabel(group, value);
          return (
            <a
              key={value}
              {...optionLink(result, group, value)}
              className={
                brand
                  ? "flex min-h-16 flex-col items-center justify-center gap-1 rounded-md border border-outline-variant bg-surface px-1 text-center font-mono text-mono-xs wrap-anywhere hover:border-outline-control aria-current:border-primary aria-current:bg-surface-container-high"
                  : `${pill} gap-1 wrap-anywhere`
              }
            >
              {brand && <Icon size={16} aria-hidden="true" />}
              {label}{" "}
              <span className="font-mono text-mono-xs">
                {counts[value] ?? 0}
              </span>
            </a>
          );
        })}
      </div>
    </FilterGroup>
  );
}
function QuickSearch({ result }: { result: FilterPreview }) {
  const specs = facetKeys
    .filter(
      (k) =>
        !["tipo", "categoria", "marca", "beneficio"].includes(k) &&
        Object.keys(result.counts[k] ?? {}).length,
    )
    .map((group) => <FacetGroup key={group} group={group} result={result} />);
  const term = removeSearchCriterion(result.query, "maxPriceCents");
  return (
    <>
      {!result.filters.origin && (
        <>
          <FacetGroup group="tipo" result={result} />
          <FacetGroup group="categoria" result={result} />
        </>
      )}
      <PriceShortcuts
        term={term}
        category={
          result.filters.facets?.categoria?.[0] ?? result.criteria.category
        }
        price={result.criteria.maxPriceCents}
        filters={result.filters}
      />
      <FacetGroup group="marca" result={result} />
      {specs.slice(0, 2)}
      {specs.length > 2 && (
        <details className="py-4">
          <summary className="cursor-pointer px-5 text-label-md">
            Mais especificações
          </summary>
          {specs.slice(2)}
        </details>
      )}
      <StoreFilters result={result} />
      <FacetGroup group="beneficio" result={result} />
    </>
  );
}
function Controls({
  result,
  mobile = false,
}: {
  result: FilterPreview;
  mobile?: boolean;
}) {
  const chips = applied(result);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
        <h2
          id="filtro-aplicados"
          tabIndex={-1}
          className="flex scroll-mt-24 items-center gap-2 text-title-md"
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          Filtros aplicados
          <span className="rounded-full bg-surface-container-high px-2 py-1 font-mono text-mono-xs">
            {chips.length}
          </span>
        </h2>
        {chips.length > 0 && (
          <a
            data-clear-filters
            href={listUrl(result.query, clearFilters(result.filters))}
            className="py-1 text-label-sm text-on-surface-variant hover:underline"
          >
            Limpar filtros
          </a>
        )}
      </div>
      <p
        id="criterios-atualizados"
        tabIndex={-1}
        className="hidden scroll-mt-28 px-5 pb-4 text-body-sm target:block"
      >
        Removemos as especificações incompatíveis com a categoria selecionada.
      </p>
      <div className="flex flex-wrap gap-2 px-5 pb-4 empty:hidden">
        {chips.map(({ label, href }) => (
          <a
            key={href}
            href={href.includes("#") ? href : `${href}#filtro-aplicados`}
            aria-label={`Remover ${label}`}
            className="inline-flex min-h-8 items-center gap-1 rounded-full bg-surface-container-high px-3 font-mono text-mono-xs hover:underline"
          >
            {label}
            <X size={13} aria-hidden="true" />
          </a>
        ))}
      </div>
      <div
        className={
          mobile
            ? "divide-y divide-outline-variant"
            : "hidden divide-y divide-outline-variant lg:block"
        }
      >
        <QuickSearch result={result} />
      </div>
    </>
  );
}
function priceTerm(cents?: number) {
  return cents ? `até ${formatBrlBudget(cents)}` : "";
}
function toggleStore(filters: CommercialFilters, id: StoreId) {
  const selected = new Set(filters.stores);
  if (!selected.delete(id)) selected.add(id);
  return { ...filters, stores: [...selected] };
}
function commercialChips({ query, filters, stores }: FilterPreview) {
  const names = new Map(stores.map((s) => [s.id, s.name]));
  const chips = (filters.stores ?? []).map((id) => ({
    label: names.get(id) ?? "Loja indisponível",
    href: listUrl(query, toggleStore(filters, id)),
  }));
  const { minPriceCents, maxPriceCents, inStock, offersOnly } = filters;
  if (minPriceCents)
    chips.push({
      label: `A partir de ${formatBrlFromCents(minPriceCents)}`,
      href: listUrl(query, { ...filters, minPriceCents: undefined }),
    });
  if (maxPriceCents)
    chips.push({
      label: `Máximo ${formatBrlFromCents(maxPriceCents)}`,
      href: listUrl(query, { ...filters, maxPriceCents: undefined }),
    });
  if (inStock)
    chips.push({
      label: "Em estoque",
      href: listUrl(query, { ...filters, inStock: false }),
    });
  if (offersOnly)
    chips.push({
      label: "Ofertas",
      href: listUrl(query, { ...filters, offersOnly: false }),
    });
  return chips;
}
function applied(result: FilterPreview) {
  const { query, criteria, brands, filters } = result;
  const recognized = recognizedFacets(criteria);
  const labels = {
    category: criteria.category && categoryLabels[criteria.category],
    memoryGeneration: criteria.memoryGeneration,
    memoryCapacityGb:
      criteria.memoryCapacityGb && `${criteria.memoryCapacityGb} GB`,
    maxPriceCents:
      criteria.maxPriceCents &&
      `Até ${formatBrlFromCents(criteria.maxPriceCents)}`,
  };
  const chips = (Object.keys(labels) as (keyof SearchCriteria)[]).flatMap(
    (key) => {
      const label = labels[key];
      return label
        ? [
            {
              label,
              href:
                key === "category" && !filters.origin && recognized.categoria
                  ? facetLink(query, filters, "categoria", recognized.categoria)
                      .href
                  : listUrl(removeSearchCriterion(query, key), filters),
            },
          ]
        : [];
    },
  );
  const term = removeSearchCriterion(query, "maxPriceCents");
  const brand = brands.find(
    (name) => name.toLowerCase() === term.toLowerCase(),
  );
  if (brand)
    chips.push({
      label: brand,
      href: listUrl(priceTerm(criteria.maxPriceCents), filters),
    });
  const extra = additionalFilters(result);
  return chips.concat(extra, commercialChips(result));
}
function additionalFilters({ filters, query, criteria }: FilterPreview) {
  const recognized = recognizedFacets(criteria);
  const chips = [];
  for (const key of facetKeys)
    for (const value of filters.facets?.[key] ?? [])
      if (!(key === "categoria" && filters.origin) && recognized[key] !== value)
        chips.push({
          label: `${groupLabels[key]} · ${optionLabel(key, value)}`,
          href: facetLink(query, filters, key, value).href,
        });
  return chips;
}
function optionLink(
  { query, filters }: FilterPreview,
  key: FacetKey,
  value: string,
) {
  const link = facetLink(query, filters, key, value);
  return {
    ...link,
    href: link.href.includes("#") ? link.href : `${link.href}#filtro-${key}`,
  };
}
function shownBrands(
  values: readonly string[],
  all: boolean,
  term: string,
  result: FilterPreview,
) {
  return values.filter((v, i) =>
    all && values.length > 9
      ? v.toLocaleLowerCase().includes(term.trim().toLocaleLowerCase())
      : i < 9 || result.filters.facets?.marca?.includes(v),
  );
}
function brandIcon(value: string) {
  return Object.hasOwn(icons, value) ? (icons[value] ?? Cpu) : Cpu;
}
function facetValues(group: FacetKey, counts: Record<string, number>) {
  return group === "tipo"
    ? kinds
    : Object.keys(counts).sort(
        (a, b) =>
          (counts[b] ?? 0) - (counts[a] ?? 0) || a.localeCompare(b, "pt-BR"),
      );
}

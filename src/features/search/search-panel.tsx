import {
  ChevronDown,
  SlidersHorizontal,
  X,
  Cpu,
  Circle,
  Triangle,
  Diamond,
  Layers,
  Hexagon,
  Square,
  Zap,
  Eye,
} from "lucide-react";
import { formatBrlFromCents } from "@/lib/format-currency";
import { listUrl } from "./navigation";
import { removeSearchCriterion, type SearchCriteria } from "./search-query";
import type { CommercialFilters, SearchResult } from "./result-schemas";

export const categoryLabels: Record<string, string> = {
  memory: "RAM",
  mouse: "Mouse",
  ssd: "SSD",
  hdd: "HD",
  cpu: "Processador",
  graphics: "GPU",
  case: "Gabinete",
  motherboard: "Placa-mãe",
  powerSupply: "Fonte",
  fan: "Ventoinha",
  "liquid-cooler": "Water cooler",
  "air-cooler": "Air cooler",
  storage: "Armazenamento",
  cooling: "Refrigeração",
  accessory: "Acessórios",
  configuration: "Configurações",
  keyboard: "Teclado",
  computador: "PC montado",
  suporte: "Suporte",
};

function priceTerm(cents?: number) {
  return cents
    ? "até " + (cents / 100).toLocaleString("pt-BR", { useGrouping: false })
    : "";
}

type StoreId = SearchResult["stores"][number]["id"];

function toggleStore(filters: CommercialFilters, id: StoreId) {
  const selected = new Set(filters.stores);
  if (!selected.delete(id)) selected.add(id);
  return { ...filters, stores: [...selected] };
}

function commercialChips({ query, filters, stores }: SearchResult) {
  const names = new Map(stores.map((s) => [s.id, s.name]));
  const chips = (filters.stores ?? []).map((id) => ({
    label: names.get(id) ?? "Loja indisponível",
    href: listUrl(query, toggleStore(filters, id)),
  }));
  const { minPriceCents, maxPriceCents, inStock, offersOnly } = filters;
  if (minPriceCents)
    chips.push({
      label: "A partir de " + formatBrlFromCents(minPriceCents),
      href: listUrl(query, { ...filters, minPriceCents: undefined }),
    });
  if (maxPriceCents)
    chips.push({
      label: "Máximo " + formatBrlFromCents(maxPriceCents),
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

function applied(result: SearchResult) {
  const { query, criteria, brands, filters } = result;
  const labels = {
    category: criteria.category && categoryLabels[criteria.category],
    memoryGeneration: criteria.memoryGeneration,
    memoryCapacityGb:
      criteria.memoryCapacityGb && criteria.memoryCapacityGb + " GB",
    maxPriceCents:
      criteria.maxPriceCents &&
      "Até " + formatBrlFromCents(criteria.maxPriceCents),
  };
  const chips = (Object.keys(labels) as (keyof SearchCriteria)[]).flatMap(
    (key) => {
      const label = labels[key];
      return label
        ? [{ label, href: listUrl(removeSearchCriterion(query, key), filters) }]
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
  return chips.concat(commercialChips(result));
}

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
const shortcuts = [
  "GPU",
  "Processador",
  "SSD",
  "RAM",
  "PC montado",
  "Mouse",
  "Teclado",
  "Acessórios",
];
const pill =
  "inline-flex min-h-8 items-center justify-center rounded-full border border-outline-variant bg-surface px-3 text-label-sm text-on-surface-variant hover:border-outline-control hover:text-on-surface aria-current:bg-primary aria-current:text-on-primary";

function StoreFilters({
  result: { query, filters, stores },
}: {
  result: SearchResult;
}) {
  const button =
    "inline-flex min-h-8 items-center rounded-control border border-outline-variant bg-surface px-3 text-label-sm text-on-surface-variant hover:border-outline-control aria-current:bg-primary aria-current:text-on-primary";
  return (
    <div className="grid gap-3 p-5">
      <h3 className="text-title-md">Lojas</h3>
      <div className="flex flex-wrap gap-2">
        <a
          href={listUrl(query, { ...filters, stores: undefined })}
          aria-current={!filters.stores?.length || undefined}
          className={button}
        >
          Todas as lojas
        </a>
        {stores.map(({ id, name }) => (
          <a
            key={id}
            href={listUrl(query, toggleStore(filters, id))}
            aria-current={filters.stores?.includes(id) || undefined}
            className={button}
          >
            {name}
          </a>
        ))}
      </div>
      <a
        className={button + " w-fit"}
        href={listUrl(query, { ...filters, inStock: !filters.inStock })}
        aria-current={filters.inStock || undefined}
      >
        Em estoque
      </a>
    </div>
  );
}

function PriceShortcuts({
  term,
  price,
  filters,
}: {
  term: string;
  price?: number;
  filters: CommercialFilters;
}) {
  const range = filters.minPriceCents || filters.maxPriceCents;
  return (
    <div className="grid gap-3 p-5">
      <h3 className="text-title-md">Faixa de preço</h3>
      <div className="grid grid-cols-2 gap-2">
        {[0, 300, 1000, 5000].map((amount) => {
          const query = [term, amount ? "até " + amount : ""].join(" ").trim();
          return (
            query.length <= 160 && (
              <a
                key={amount}
                href={listUrl(query, {
                  ...filters,
                  minPriceCents: undefined,
                  maxPriceCents: undefined,
                })}
                aria-current={
                  (!range && (price ?? 0) === amount * 100) || undefined
                }
                className="flex min-h-9 items-center rounded-control border border-outline-variant bg-surface px-2 font-mono text-mono-xs text-on-surface-variant hover:border-outline-control aria-current:border-primary aria-current:bg-surface-container-high aria-current:text-on-surface"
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

function QuickSearch({ result }: { result: SearchResult }) {
  const term = removeSearchCriterion(result.query, "maxPriceCents");
  const price = result.criteria.maxPriceCents;
  function link(text: string) {
    const next = [text, priceTerm(price)].join(" ").trim();
    return {
      href: listUrl(next, result.filters),
      "aria-current":
        text.toLowerCase() === term.toLowerCase()
          ? ("true" as const)
          : undefined,
    };
  }
  return (
    <>
      <div className="grid gap-3 p-5">
        <h3 className="text-label-sm tracking-wider text-on-surface-variant uppercase">
          Universo
        </h3>
        <div className="grid grid-cols-3 rounded-full border border-outline-variant bg-surface p-1">
          {["", "PC", "Periféricos"].map((text) => (
            <a
              key={text}
              {...link(text)}
              className="grid min-h-9 place-items-center rounded-full text-label-sm wrap-anywhere text-on-surface-variant hover:text-on-surface aria-current:bg-primary aria-current:text-on-primary"
            >
              {text || "Todos"}
            </a>
          ))}
        </div>
      </div>
      <div className="grid gap-3 p-5">
        <h3 className="flex flex-wrap items-center justify-between gap-1 text-title-md">
          Marca
          <span className="font-mono text-mono-xs text-on-surface-variant">
            Seleção rápida
          </span>
        </h3>
        <div className="grid grid-cols-3 gap-2">
          {result.brands.slice(0, 9).map((name) => {
            const Icon = icons[name] ?? Cpu;
            return (
              <a
                key={name}
                {...link(name)}
                className="flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface px-1 text-center font-mono text-mono-xs wrap-anywhere hover:border-outline-control aria-current:border-primary aria-current:bg-surface-container-high"
              >
                <Icon
                  aria-hidden
                  size={16}
                  className="text-on-surface-variant"
                />
                {name}
              </a>
            );
          })}
        </div>
      </div>
      <div className="grid gap-3 p-5">
        <h3 className="text-title-md">Categoria</h3>
        <div className="flex flex-wrap gap-2">
          {["", ...shortcuts].map((text) => (
            <a key={text} {...link(text)} className={pill}>
              {text || "Todas"}
            </a>
          ))}
        </div>
      </div>
      <PriceShortcuts term={term} price={price} filters={result.filters} />
      <StoreFilters result={result} />
    </>
  );
}

export function SearchPanel({ result }: { result: SearchResult }) {
  const chips = applied(result);
  return (
    <aside
      aria-label="Filtros de busca"
      className="min-w-0 self-start rounded-lg border border-outline-variant bg-surface-container-low inset-shadow-specular lg:sticky lg:top-28 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:max-h-search-panel lg:overflow-auto"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
        <h2 className="flex items-center gap-2 text-title-md">
          <SlidersHorizontal size={16} aria-hidden />
          Filtros aplicados
          <span className="rounded-full bg-surface-container-high px-2 py-1 font-mono text-mono-xs">
            {chips.length}
          </span>
        </h2>
        {chips.length > 0 && (
          <a
            href="/busca"
            className="py-1 text-label-sm text-on-surface-variant hover:underline"
          >
            Limpar tudo
          </a>
        )}
      </div>
      <div className="flex flex-wrap gap-2 px-5 pb-4 empty:hidden">
        {chips.map(({ label, href }) => (
          <a
            key={href}
            href={href}
            aria-label={"Remover " + label}
            className="inline-flex min-h-8 items-center gap-1 rounded-full bg-surface-container-high px-3 font-mono text-mono-xs hover:underline"
          >
            {label}
            <X size={13} aria-hidden />
          </a>
        ))}
      </div>
      <div className="border-t border-outline-variant">
        <input
          id="expand-search"
          type="checkbox"
          className="peer sr-only lg:hidden"
          aria-controls="search-shortcuts"
        />
        <label
          htmlFor="expand-search"
          className="flex min-h-11 cursor-pointer items-center justify-between rounded-md px-5 text-label-md peer-focus-visible:outline-2 peer-focus-visible:outline-info lg:hidden"
        >
          Mostrar filtros rápidos <ChevronDown size={16} aria-hidden />
        </label>
        <div
          id="search-shortcuts"
          className="hidden divide-y divide-outline-variant peer-checked:block lg:block"
        >
          <QuickSearch result={result} />
        </div>
      </div>
    </aside>
  );
}

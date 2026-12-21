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
import { PriceShortcuts } from "./price-shortcuts";
import { facetKeys, kinds, type FacetKey } from "./result-schemas";
import { facetLink, listUrl } from "./navigation";
import { removeSearchCriterion, type SearchCriteria } from "./search-query";
import type { CommercialFilters, SearchResult } from "./result-schemas";

export const categoryLabels: Record<string, string> = {
  memory: "RAM",
  mouse: "Mouse",
  ssd: "SSD",
  hdd: "HD",
  cpu: "Processador",
  graphics: "GPU",
  "placa-de-video": "GPU",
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
  for (const key of facetKeys)
    for (const value of filters.facets?.[key] ?? [])
      chips.push({
        label: optionLabel(key, value),
        href: facetLink(query, filters, key, value).href,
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
const groupLabels: Record<FacetKey, string> = {
  tipo: "Tipo",
  categoria: "Categoria",
  marca: "Marca",
  chip: "Fabricante do chip",
  video: "Memória de vídeo",
  capacidade: "Capacidade",
  geracao: "Geração",
  frequencia: "Taxa de transferência",
  potencia: "Potência",
  formato: "Formato da placa",
  soquete: "Soquete",
  diametro: "Diâmetro",
  protocolo: "Protocolo",
};
const types: Record<string, string> = {
  component: "Componentes",
  peripheral: "Periféricos",
  accessory: "Acessórios",
  configuration: "Configurações",
  desktop: "PCs montados",
};
function optionLabel(key: FacetKey, value: string) {
  if (key === "tipo") return types[value] ?? value;
  if (key === "categoria" && Object.hasOwn(categoryLabels, value))
    return categoryLabels[value] ?? value;
  return value;
}
const pill =
  "inline-flex min-h-8 items-center justify-center rounded-full border border-outline-variant bg-surface px-3 text-label-sm text-on-surface-variant hover:border-outline-control hover:text-on-surface aria-current:bg-primary aria-current:text-on-primary";

function StoreFilters({
  result: { query, filters, stores, storeCounts, stockCount },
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
            {name}{" "}
            <span aria-hidden className="ml-1">
              {storeCounts[id] ?? 0}
            </span>
          </a>
        ))}
      </div>
      <a
        className={button + " w-fit"}
        href={listUrl(query, { ...filters, inStock: !filters.inStock })}
        aria-current={filters.inStock || undefined}
      >
        Em estoque{" "}
        <span aria-hidden className="ml-1">
          {stockCount}
        </span>
      </a>
    </div>
  );
}

function FacetGroup({
  result,
  group,
}: {
  result: SearchResult;
  group: FacetKey;
}) {
  const counts = result.counts[group] ?? {};
  const brand = group === "marca";
  const values =
    group === "tipo"
      ? kinds
      : Object.keys(counts).sort(
          (a, b) =>
            (counts[b] ?? 0) - (counts[a] ?? 0) || a.localeCompare(b, "pt-BR"),
        );
  if (!values.length) return null;
  return (
    <div className="grid gap-3 p-5">
      <h3 className="text-title-md">{groupLabels[group]}</h3>
      <div
        className={brand ? "grid grid-cols-3 gap-2" : "flex flex-wrap gap-2"}
      >
        {values.map((value) => {
          const Icon = Object.hasOwn(icons, value)
            ? (icons[value] ?? Cpu)
            : Cpu;
          const label = optionLabel(group, value);
          return (
            <a
              key={value}
              {...facetLink(result.query, result.filters, group, value)}
              className={
                brand
                  ? "flex min-h-16 flex-col items-center justify-center gap-1 rounded-md border border-outline-variant bg-surface px-1 text-center font-mono text-mono-xs wrap-anywhere hover:border-outline-control aria-current:border-primary aria-current:bg-surface-container-high"
                  : pill + " gap-1 wrap-anywhere"
              }
            >
              {brand && <Icon size={16} aria-hidden />}
              {label}{" "}
              <span className="font-mono text-mono-xs">
                {counts[value] ?? 0}
              </span>
            </a>
          );
        })}
      </div>
    </div>
  );
}
function QuickSearch({ result }: { result: SearchResult }) {
  const term = removeSearchCriterion(result.query, "maxPriceCents");
  return (
    <>
      <FacetGroup group="tipo" result={result} />
      <FacetGroup group="categoria" result={result} />
      <PriceShortcuts
        term={term}
        query={result.query}
        price={result.criteria.maxPriceCents}
        filters={result.filters}
      />
      {facetKeys.slice(2).map((group) => (
        <FacetGroup key={group} group={group} result={result} />
      ))}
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
            href={listUrl(result.query, { order: result.filters.order })}
            className="py-1 text-label-sm text-on-surface-variant hover:underline"
          >
            Limpar filtros
          </a>
        )}
      </div>
      <p
        id="criterios-atualizados"
        className="hidden scroll-mt-28 px-5 pb-4 text-body-sm target:block"
      >
        Removemos as especificações incompatíveis com a categoria selecionada.
      </p>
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

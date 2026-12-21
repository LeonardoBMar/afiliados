import { Suspense } from "react";
import { SkipLink } from "@/components/skip-link";
import { FullFooter } from "@/features/footer/footer";
import { Header } from "@/features/navigation/header";
import { readRadar } from "@/features/radar/dal";
import { readDemoTower, readResults } from "@/features/search/dal";
import { listUrl, readFilters } from "@/features/search/navigation";
import { markHighlights } from "@/features/search/queries";
import {
  filterPreview,
  previewSchema,
  searchInput,
} from "@/features/search/result-schemas";
import { PreviewItem, SearchResults } from "@/features/search/results";
import { SearchField } from "@/features/search/search-field";
import { SearchPanel } from "@/features/search/search-panel";
import { SearchVisit } from "@/features/search/search-visit";
import { SelectionGate } from "@/features/search/selection-gate";
import { toUrlSearchParams } from "@/lib/page-search-params";
import { Selection } from "./selection";
import type {
  CommercialFilters,
  Preview,
} from "@/features/search/result-schemas";
import type { PageSearchParams } from "@/lib/page-search-params";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Busca",
  robots: { index: false, follow: false },
};
const destinations = [
  { name: "Modo Guiado", href: "/modo-guiado" },
  { name: "Radar de Ofertas", href: "/#radar-titulo" },
  { name: "Como funciona", href: "/como-funciona" },
];
type Props = { searchParams: Promise<PageSearchParams> };
type ResultsProps = {
  query: string;
  preview?: Preview;
  filters: CommercialFilters;
  failure?: boolean;
};
export default function SearchPage({ searchParams }: Props) {
  return (
    <>
      <SkipLink />
      <Header home={false} destinations={destinations} />
      <main
        id="conteudo"
        data-search
        className="mx-auto w-full max-w-7xl flex-1 px-gutter-md pt-8 pb-20 sm:px-page-margin 2xl:max-w-360"
      >
        <h1 className="sr-only">Busca</h1>
        <Suspense
          fallback={
            <p className="min-h-96" role="status">
              Carregando busca…
            </p>
          }
        >
          <Content searchParams={searchParams} />
        </Suspense>
      </main>
      <FullFooter />
    </>
  );
}
async function Content({ searchParams }: Props) {
  const values = await searchParams;
  const { q = "", item, revisao, cenario } = values;
  const parsed = searchInput.safeParse(q);
  if (!parsed.success)
    return (
      <>
        <SearchField />
        <p role="alert">Informe uma única consulta com até 160 caracteres.</p>
      </>
    );
  const query = parsed.data;
  const selected = readFilters(toUrlSearchParams(values));
  if (!selected.success)
    return (
      <p role="alert">
        Filtros inválidos.{" "}
        <a className="underline" href={listUrl(query, selected.recovered)}>
          Remover filtros inválidos
        </a>
      </p>
    );
  const filters = selected.data;
  if (cenario === "arquivada" || cenario === "sem-compatibilidade")
    return (
      <>
        <SearchField filters={filters} initial={query} />
        <p role="status" className="py-6">
          Simulação ·{" "}
          {cenario === "arquivada"
            ? "Referência arquivada."
            : "Nenhum produto com compatibilidade confirmada."}{" "}
          <a className="underline" href={listUrl(query, filters)}>
            Retomar a busca
          </a>
        </p>
      </>
    );
  if (item !== undefined || revisao !== undefined) {
    const preview = previewSchema.safeParse({ item, revisao });
    return preview.success ? (
      <Results filters={filters} query={query} preview={preview.data} />
    ) : (
      <PreviewItem filters={filters} query={query} />
    );
  }
  const content = (
    <div
      key={JSON.stringify(values)}
      className="grid grid-cols-1 items-start gap-y-4 lg:grid-cols-search lg:grid-rows-search lg:gap-x-8"
    >
      <div className="min-w-0 lg:col-start-2">
        <SearchField filters={filters} initial={query} />
      </div>
      <Results filters={filters} query={query} failure={cenario === "falha"} />
    </div>
  );
  return (
    <SelectionGate key={JSON.stringify(values)} filters={filters} query={query}>
      {content}
    </SelectionGate>
  );
}
async function Results({ query, preview, filters, failure }: ResultsProps) {
  const result = failure
    ? null
    : await readResults(preview ? "" : query, preview, filters).catch(
        () => null,
      );
  if (!result)
    return (
      <div role="alert" className="lg:col-start-2">
        Não foi possível consultar o catálogo.{" "}
        <a href={listUrl(query, filters)} className="underline">
          Tentar novamente
        </a>
      </div>
    );
  if (preview)
    return (
      <>
        {result.items[0] && (
          <SearchVisit key={result.items[0].id} event="detail" />
        )}
        <PreviewItem filters={filters} query={query} item={result.items[0]} />
      </>
    );
  const [tower, radar] = await Promise.all([
    readDemoTower().catch(() => []),
    readRadar("highlights", "full-radar").catch(() => null),
  ]);
  const display =
    radar?.status === "available"
      ? {
          ...result,
          items: markHighlights(
            result.items,
            radar.cards.map((card) => card.offer.id),
          ),
        }
      : result;
  return (
    <>
      <SearchVisit
        event={result.total ? "results" : "empty"}
        filtered={hasFilters(filters)}
      />
      <SearchPanel initial={filterPreview(result)} />
      <Selection result={display} tower={tower}>
        {!filters.origin && <SearchResults result={display} />}
      </Selection>
    </>
  );
}

function hasFilters(filters: CommercialFilters) {
  return Boolean(
    filters.stores?.length ||
    Object.keys(filters.facets ?? {}).length ||
    filters.minPriceCents !== undefined ||
    filters.maxPriceCents !== undefined ||
    filters.inStock ||
    filters.offersOnly,
  );
}

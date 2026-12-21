import type { Metadata } from "next";
import { Suspense } from "react";
import { Header } from "@/features/navigation/header";
import { FullFooter } from "@/features/footer/footer";
import { SearchField } from "@/features/search/search-field";
import { SearchPanel } from "@/features/search/search-panel";
import { PreviewItem, SearchResults } from "@/features/search/results";
import { readResults } from "@/features/search/dal";
import {
  filterPreviewSchema,
  searchInput,
  previewSchema,
  type Preview,
  type CommercialFilters,
} from "@/features/search/result-schemas";
import { readFilters, listUrl } from "@/features/search/navigation";
import {
  type PageSearchParams,
  toUrlSearchParams,
} from "@/lib/page-search-params";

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

export default function SearchPage({ searchParams }: Props) {
  return (
    <>
      <a
        href="#conteudo"
        className="sr-only rounded-control bg-primary text-on-primary focus-visible:not-sr-only focus-visible:fixed focus-visible:top-4 focus-visible:left-4 focus-visible:z-30 focus-visible:p-4"
      >
        Ir para o conteúdo
      </a>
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
  return (
    <div className="grid grid-cols-1 items-start gap-y-4 lg:grid-cols-search lg:grid-rows-search lg:gap-x-8">
      <div className="min-w-0 lg:col-start-2">
        <SearchField filters={filters} initial={query} />
      </div>
      <Suspense
        fallback={
          <div className="min-h-96 lg:col-start-2" role="status">
            Carregando resultados…
          </div>
        }
      >
        <Results
          filters={filters}
          query={query}
          failure={cenario === "falha"}
        />
      </Suspense>
    </div>
  );
}

async function Results({
  query,
  preview,
  filters,
  failure,
}: {
  query: string;
  preview?: Preview;
  filters: CommercialFilters;
  failure?: boolean;
}) {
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
      <PreviewItem filters={filters} query={query} item={result.items[0]} />
    );
  return (
    <>
      <SearchPanel initial={filterPreviewSchema.strip().parse(result)} />
      <SearchResults result={result} />
    </>
  );
}

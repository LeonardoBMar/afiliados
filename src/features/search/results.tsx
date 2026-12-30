import { ChevronDown, SearchX } from "lucide-react";
import Link from "next/link";
import { FragmentFocus } from "@/components/fragment-focus";
import { Card, CardBody, CardFooter } from "@/components/ui/card";
import { categoryLabels } from "@/features/catalog/category-labels";
import { gameLabels } from "@/features/catalog/profile-labels";
import { productAnchor } from "@/lib/product-navigation";
import { CompareProducts, CompareToggle } from "./compare-products";
import { resultCount } from "./facet-labels";
import { pageSize } from "./facets";
import { itemUrl, listUrl, searchUrl } from "./navigation";
import { OfferButton, OfferPanel } from "./offer-panel";
import { PartEvaluation } from "./part-evaluation";
import { ViewSwitch } from "./presentation";
import { Illustration, ItemPrice } from "./product-summary";
import { LegacyProduct, SearchVisit } from "./search-visit";
import { clearFilters } from "./selection";
import { SortSummary } from "./sort-summary";
import type {
  CommercialFilters,
  ResultItem,
  SearchResult,
} from "./result-schemas";
const typeLabels = {
  component: "Componente",
  peripheral: "Periférico",
  accessory: "Acessório",
  desktop: "PC montado",
  configuration: "PC para montar",
};
const cardActions: Partial<Record<ResultItem["kind"], string>> = {
  desktop: "Ver PC",
  configuration: "Ver configuração",
};
type PreviewItemProps = {
  item?: ResultItem;
  query: string;
  filters: CommercialFilters;
};
type ResultCardProps = {
  item: ResultItem;
  query: string;
  filters: CommercialFilters;
  first: boolean;
};
type SearchResultsProps = { result: SearchResult };
export function PreviewItem({ item, query, filters }: PreviewItemProps) {
  const origin = searchUrl(query, undefined, undefined, filters);
  if (item && item.kind !== "configuration")
    return <LegacyProduct modelId={item.id} origin={origin} />;
  return (
    <div className="grid justify-items-start gap-5">
      <a
        className="py-2 text-label-lg underline"
        href={
          origin + (item ? `#${productAnchor(item.id, item.revision)}` : "")
        }
      >
        Voltar à busca
      </a>
      {item ? (
        <>
          <SearchVisit key={item.id} event="detail" />
          <Illustration item={item} preload />
          <p className="text-label-lg text-on-surface-variant">
            {typeLabels[item.kind]} · Detalhe simulado
          </p>
          <h2 className="text-headline-md">{item.name}</h2>
          {item.summary && <p>{item.summary}</p>}
          <ItemPrice item={item} />
        </>
      ) : (
        <p>Este item não está mais disponível.</p>
      )}
    </div>
  );
}
export function SearchResults({ result }: SearchResultsProps) {
  const { query, items, game, correction, filters } = result;

  return (
    <section
      className="grid min-w-0 content-start gap-5 lg:col-start-2"
      aria-label="Resultados"
    >
      <FragmentFocus sectionIds={["resultados"]} />
      <div className="flex flex-wrap items-center justify-between gap-2 text-on-surface-variant">
        <h2
          id="resultados"
          tabIndex={-1}
          className="scroll-mt-28 font-mono text-mono-sm"
          aria-live="polite"
        >
          {items.length > 0 ? resultCount(result.total) : "Nenhum resultado"}
        </h2>
        <div className="flex flex-wrap items-center gap-3 text-label-md">
          <span>Catálogo simulado</span>
          <SortOrder key={JSON.stringify(filters)} result={result} />
          <ViewSwitch />
        </div>
      </div>

      {game && (
        <Link
          className="w-fit rounded-control bg-primary px-4 py-3 text-label-lg text-on-primary hover:bg-primary-hover"
          href={`/modo-guiado?jogo=${game}`}
        >
          Encontrar meu PC ideal para {gameLabels[game]}
        </Link>
      )}
      {correction && (
        <p>
          Você quis dizer{" "}
          <a
            className="text-info underline"
            href={listUrl(correction, result.filters)}
          >
            {correction}
          </a>
          ?
        </p>
      )}
      {items.length === 0 && (
        <p className="rounded-lg border border-outline-variant bg-surface-container-low p-8 text-center">
          <SearchX
            aria-hidden="true"
            className="mx-auto mb-4 text-on-surface-variant"
          />
          <Recovery result={result} />
        </p>
      )}
      <OfferPanel stores={result.filters.stores}>
        <CompareProducts
          available={items}
          query={query}
          filters={result.filters}
        >
          <ul
            data-search-items
            data-return-url={searchUrl(query, undefined, undefined, filters)}
            className="grid min-w-0 gap-5 sm:grid-cols-2 md:max-lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4"
          >
            {items.map((item, index) => (
              <ResultCard
                first={index === 0}
                key={`${item.kind}:${item.id}`}
                item={item}
                query={query}
                filters={result.filters}
              />
            ))}
          </ul>
          <Pages result={result} />
        </CompareProducts>
      </OfferPanel>
    </section>
  );
}
function ResultCard({ item, query, filters, first }: ResultCardProps) {
  const label = typeLabels[item.kind];
  const category =
    item.kind !== "configuration" &&
    item.category &&
    categoryLabels[item.category];
  return (
    <li className="min-w-0">
      <article
        id={productAnchor(item.id, item.revision)}
        className="flex h-full scroll-mt-24 flex-col"
      >
        <a
          data-model-id={item.kind !== "configuration" ? item.id : undefined}
          href={itemUrl(query, item, filters)}
          className="group block grow scroll-mt-24 rounded-lg"
        >
          <Card
            data-search-card
            className="h-full justify-between wrap-anywhere group-hover:border-outline-control"
          >
            <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-mono-xs text-on-surface-variant">
              <span>
                {[item.brand, category || label].filter(Boolean).join(" • ")}
              </span>
              {item.revision !== undefined && (
                <span>Revisão {item.revision}</span>
              )}
              {item.hardwareRevision && <span>{item.hardwareRevision}</span>}
            </div>
            <Illustration item={item} preload={first} />
            <CardBody className="space-y-1.5">
              <h3 className="text-title-md text-balance">{item.name}</h3>
              {item.fps !== undefined && (
                <p className="text-label-sm">
                  {item.fps} FPS médios · {item.preset}
                </p>
              )}
              <p className="font-mono text-mono-xs text-on-surface-variant">
                {description(item) || label}
              </p>
            </CardBody>
            <CardFooter
              data-search-price
              className="flex-wrap justify-between gap-2"
            >
              <ItemPrice item={item} />
              <span className="rounded-control bg-primary px-3 py-2 text-label-md text-on-primary group-hover:bg-primary-hover">
                {cardActions[item.kind] ?? "Ver"}
              </span>
            </CardFooter>
          </Card>
        </a>
        <OfferButton item={item} /> <PartEvaluation item={item} />
        <CompareToggle item={item} />
      </article>
    </li>
  );
}
function SortOrder({
  result: { filters, query, hasDiscount },
}: {
  result: SearchResult;
}) {
  const options = [
    { label: "Mais relevantes", order: undefined },
    { label: "Menor preço", order: "price-asc" },
    { label: "Maior preço", order: "price-desc" },
    { label: "Nome de A a Z", order: "name" },
    { label: "Maior desconto", order: "discount" },
  ] as const;
  return (
    <div className="flex flex-wrap items-start gap-2">
      <span className="py-2">Ordenar</span>
      <details className="rounded-control border border-outline-variant bg-surface-container-low text-on-surface">
        <SortSummary>
          {options.find((o) => o.order === filters.order)?.label}
          <ChevronDown size={16} aria-hidden="true" />
        </SortSummary>
        {options
          .filter(
            (o) =>
              o.order !== filters.order &&
              (o.order !== "discount" || hasDiscount),
          )
          .map(({ label, order }) => (
            <a
              key={label}
              className="block px-3 py-2 hover:bg-surface-container-high"
              href={`${listUrl(query, { ...filters, order })}#ordenar`}
            >
              {label}
            </a>
          ))}
      </details>
    </div>
  );
}
function Recovery({
  result: { query, filters, emptyReason },
}: {
  result: SearchResult;
}) {
  if (emptyReason === "stock")
    return (
      <>
        Nenhuma oferta em estoque com preço válido.{" "}
        <a
          className="underline"
          href={listUrl(query, {
            ...filters,
            inStock: false,
            offersOnly: false,
          })}
        >
          Ver também itens sem preço
        </a>
      </>
    );
  if (emptyReason === "filters")
    return (
      <>
        Nenhum produto atende aos filtros atuais.{" "}
        <a className="underline" href={listUrl(query, clearFilters(filters))}>
          Rever sem filtros adicionais
        </a>
      </>
    );
  return (
    <>
      Não encontramos correspondências.{" "}
      <a className="underline" href="#campo-busca">
        Revisar pesquisa
      </a>
    </>
  );
}
function Pages({
  result: { total, filters, query },
}: {
  result: SearchResult;
}) {
  const pages = Math.ceil(total / pageSize);
  if (pages < 2) return null;
  const page = filters.page ?? 1;
  function url(n: number) {
    return searchUrl(query, undefined, undefined, { ...filters, page: n });
  }
  return (
    <nav
      aria-label="Páginas da busca"
      className="flex flex-wrap items-center justify-center gap-4 text-label-md"
    >
      {page > 1 && (
        <a className="py-3 underline" href={url(page - 1)}>
          Página anterior
        </a>
      )}
      <span>
        Página {page} de {pages}
      </span>
      {page < pages && (
        <a className="py-3 underline" href={url(page + 1)}>
          Próxima página
        </a>
      )}
    </nav>
  );
}
function description(item: ResultItem) {
  const facts = Object.entries(item.attributes ?? {}).map(([key, value]) =>
    key === "chip" ? `Chip ${value}` : value,
  );
  return facts.length > 0 ? facts.slice(0, 3).join(" · ") : item.summary;
}

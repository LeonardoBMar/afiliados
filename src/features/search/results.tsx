import {
  ChevronDown,
  CircuitBoard,
  Cpu,
  MemoryStick,
  Monitor,
  Package,
  PcCase,
  Plug,
  SearchX,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Card, CardBody, CardFooter } from "@/components/ui/card";
import { formatBrlFromCents } from "@/lib/format-currency";
import { categoryLabels } from "./facet-labels";
import { discount, pageSize } from "./facets";
import { listUrl, searchUrl } from "./navigation";
import { SearchNavigation, ViewSwitch } from "./presentation";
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
const icons: Record<string, typeof Cpu> = {
  memory: MemoryStick,
  case: PcCase,
  motherboard: CircuitBoard,
  powerSupply: Plug,
  accessory: Package,
  desktop: Monitor,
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
  return (
    <div className="grid justify-items-start gap-5">
      <a
        className="py-2 text-label-lg underline"
        href={
          searchUrl(query, undefined, undefined, filters) +
          (item ? `#${productId(item)}` : "")
        }
      >
        Voltar à busca
      </a>
      {item ? (
        <>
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
  const { query, items, game, correction } = result;
  return (
    <section
      className="grid min-w-0 content-start gap-5 lg:col-start-2"
      aria-label="Resultados"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-on-surface-variant">
        <h2 className="font-mono text-mono-sm" aria-live="polite">
          {items.length > 0 ? resultCount(result.total) : "Nenhum resultado"}
        </h2>
        <div className="flex flex-wrap items-center gap-3 text-label-md">
          <span>Catálogo simulado</span>
          <SortOrder result={result} />
          <ViewSwitch />
        </div>
      </div>
      <SearchNavigation />
      {game && (
        <Link
          className="w-fit rounded-control bg-primary px-4 py-3 text-label-lg text-on-primary hover:bg-primary-hover"
          href={`/modo-guiado?jogo=${game}`}
        >
          Encontrar meu PC ideal para {game === "cs2" ? "CS2" : "Valorant"}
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
      <ul
        data-search-items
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
    </section>
  );
}
function Illustration({
  item,
  preload = false,
}: {
  item: ResultItem;
  preload?: boolean;
}) {
  const Icon =
    icons[item.category ?? item.kind] ??
    (item.kind === "accessory" ? Package : Cpu);
  return (
    <div
      data-search-illustration
      className="grid w-full max-w-96 place-items-center rounded-md border border-outline-variant bg-surface p-2"
    >
      {item.thumbnail ? (
        <Image
          src={item.thumbnail}
          alt=""
          preload={preload}
          width={320}
          height={240}
          sizes="(max-width:640px) 85vw, 260px"
          className="aspect-square w-full rounded-sm object-contain"
        />
      ) : (
        <div className="grid aspect-square w-full place-items-center text-on-surface-variant">
          <Icon size={64} strokeWidth={1} aria-hidden="true" />
        </div>
      )}
    </div>
  );
}
function ItemPrice({ item }: { item: ResultItem }) {
  if (!item.pixCents)
    return (
      <span className="text-body-sm text-on-surface-variant">
        Preço pendente
      </span>
    );
  return (
    <span className="grid gap-1">
      {item.referenceCents !== undefined && (
        <span className="text-label-sm text-on-surface-variant">
          <s>{formatBrlFromCents(item.referenceCents)}</s> ·{" "}
          {Math.floor(100 * discount(item))}% de desconto
        </span>
      )}
      <span className="font-mono text-mono-md tabular-nums">
        {formatBrlFromCents(item.pixCents)}
      </span>
      <span className="text-label-sm text-on-surface-variant">
        {item.kind === "configuration"
          ? "Soma das peças no PIX"
          : [item.store, "PIX"].filter(Boolean).join(" · ")}
      </span>
      {(item.otherStoreCount ?? 0) > 0 && (
        <span className="text-label-sm text-on-surface-variant">
          + {item.otherStoreCount}{" "}
          {item.otherStoreCount === 1 ? "outra loja" : "outras lojas"}
        </span>
      )}
    </span>
  );
}
function ResultCard({ item, query, filters, first }: ResultCardProps) {
  const label = typeLabels[item.kind];
  const category = item.category && categoryLabels[item.category];
  return (
    <li className="min-w-0">
      <article className="h-full">
        <a
          id={productId(item)}
          href={searchUrl(query, item.id, item.revision, filters)}
          className="group block h-full scroll-mt-24 rounded-lg"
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
            <CardFooter data-search-price className="justify-between">
              <ItemPrice item={item} />
              <span className="rounded-control bg-primary px-3 py-2 text-label-md text-on-primary group-hover:bg-primary-hover">
                Ver
              </span>
            </CardFooter>
          </Card>
        </a>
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
        <a className="underline" href={listUrl(query)}>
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
function productId(item: ResultItem) {
  return `produto-${item.revision ?? 0}-${encodeURIComponent(item.id)}`;
}
function resultCount(total: number) {
  return total === 1
    ? "1 resultado encontrado"
    : `${total} resultados encontrados`;
}

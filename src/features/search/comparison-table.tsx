"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { formatBrlFromCents } from "@/lib/format-currency";
import { groupLabels, optionLabel } from "./facet-labels";
import { peripheralFacets } from "./facets";
import { itemUrl } from "./navigation";
import { OfferButton } from "./offer-panel";
import {
  comparisonLabels,
  useBuildAction,
  useEvaluation,
} from "./part-evaluation";
import { Illustration, ItemPrice } from "./product-summary";
import { facetKeys } from "./result-schemas";
import type { CommercialFilters, FacetKey, ResultItem } from "./result-schemas";
import type { ReactNode } from "react";
const numericFacets = new Set<FacetKey>([
  "capacidade",
  "video",
  "potencia",
  "diametro",
  "frequencia",
  "peso",
  "taxa-consulta",
  "bateria",
  "ram",
  "armazenamento",
  "diagonal",
  "taxa",
]);
type ActionRowProps = {
  label: string;
  items: ResultItem[];
  actions: ReactNode[];
};
type ComparisonTableProps = {
  titleId?: string;
  onReturn: () => void;
  items: ResultItem[];
  query: string;
  filters: CommercialFilters;
};
type DesktopOfferProps = {
  item: ResultItem;
  selected?: string;
  onSelect: (id: string) => void;
};
type ModelHeadProps = Pick<ComparisonTableProps, "items" | "query" | "filters">;
type RowProps = {
  items: ResultItem[];
  numeric?: boolean;
  missing?: string;
  label: string;
  values: (string | undefined)[];
};
export function ComparisonTable(props: ComparisonTableProps) {
  const { titleId, onReturn, items, query, filters } = props;
  const build = useBuildAction();
  const region = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = region.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      const focused = document.activeElement;
      if (
        (focused instanceof HTMLButtonElement ||
          focused instanceof HTMLSelectElement) &&
        node.contains(focused)
      )
        reveal(focused);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="flex max-h-dvh flex-col overflow-auto">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant p-3">
        <h2 id={titleId} className="text-title-lg">
          Comparar modelos
        </h2>
        <Button tone="neutral" size="sm" onClick={onReturn}>
          Fechar comparação
        </Button>
      </header>
      <p className="px-3 pt-2 text-label-sm text-on-surface-variant">
        Catálogo simulado · {items.length} modelos
        <span className="lg:hidden"> · Deslize para ver mais</span>
      </p>
      <div
        ref={region}
        role="region"
        aria-label="Tabela de comparação com rolagem"
        tabIndex={0}
        className="min-h-16 overflow-auto overscroll-contain p-2"
      >
        <table className="w-full border-separate border-spacing-0 text-left text-body-sm">
          <caption className="sr-only">
            Comparação de {items.length} modelos
          </caption>
          <ModelHead items={items} query={query} filters={filters} />
          {items[0]?.kind === "desktop" ? (
            <DesktopSpecifications items={items} />
          ) : (
            <Specifications items={items} />
          )}
        </table>
      </div>
      {build?.notice}
    </div>
  );
}
function ModelHead({ items, query, filters }: ModelHeadProps) {
  return (
    <thead>
      <tr>
        <th
          scope="col"
          className="sticky left-0 min-w-24 bg-surface-container-low p-2 align-bottom"
        >
          Modelo
        </th>
        {items.map((item) => (
          <th
            key={item.id}
            scope="col"
            className="min-w-44 scroll-ml-36 p-2 text-center align-bottom wrap-anywhere"
          >
            <a
              className="mt-2 block scroll-ml-36 py-2 text-title-md underline"
              onFocus={(event) => reveal(event.currentTarget.lastElementChild)}
              data-model-id={item.id}
              href={itemUrl(query, item, filters)}
            >
              <div className="mx-auto max-w-36">
                <Illustration item={item} />
              </div>
              <span className="block scroll-ml-32">{item.name}</span>
            </a>
          </th>
        ))}
      </tr>
    </thead>
  );
}

function DesktopOffer({ item, selected, onSelect }: DesktopOfferProps) {
  const options = item.desktopComparison?.offers ?? [];
  if (options.length < 2) return options.length ? "Oferta única" : "Sem oferta";
  return (
    <select
      ref={retainOfferFocus}
      aria-label={`Oferta de ${item.name}`}
      className="min-h-11 w-full max-w-44 scroll-ml-32 rounded-control border border-outline-control bg-surface px-2 text-label-md"
      value={selected}
      onChange={(event) => onSelect(event.currentTarget.value)}
    >
      {options.map((option) => (
        <option key={option.id} value={option.id}>
          {formatBrlFromCents(option.pixCents)} · {option.seller}
        </option>
      ))}
    </select>
  );
}

function DesktopSpecifications({ items }: { items: ResultItem[] }) {
  const [choices, setChoices] = useState<Record<string, string>>({});
  const offers = items.map(({ id, desktopComparison }) => {
    const options = desktopComparison?.offers ?? [];
    return options.find((option) => option.id === choices[id]) ?? options[0];
  });
  const rows = [
    [
      "Revisão",
      items.map((item) => item.desktopComparison?.revision.toString()),
    ],
    ["Composição", items.map((item) => item.desktopComparison?.composition)],
    ["Processador", items.map((item) => item.attributes?.cpu)],
    ["Placa de vídeo", items.map((item) => item.attributes?.gpu)],
    ["Memória RAM", items.map((item) => item.attributes?.ram)],
    ["Armazenamento", items.map((item) => item.attributes?.armazenamento)],
    ["Wi-Fi", items.map((item) => item.desktopComparison?.connectivity.wifi)],
    [
      "Bluetooth",
      items.map((item) => item.desktopComparison?.connectivity.bluetooth),
    ],
    [
      "Ethernet",
      items.map((item) => item.desktopComparison?.connectivity.ethernet),
    ],
    ["Portas", items.map((item) => item.desktopComparison?.connectivity.ports)],
    ["Entrega", offers.map((offer) => offer?.delivery)],
    ["Sistema operacional", offers.map((offer) => offer?.system)],
    ["Garantia", offers.map((offer) => offer?.warranty)],
  ] as const;
  return (
    <tbody>
      <ActionRow
        label="Oferta"
        items={items}
        actions={items.map((item, index) => (
          <DesktopOffer
            key={item.id}
            item={item}
            selected={offers[index]?.id}
            onSelect={(id) =>
              setChoices((current) => ({ ...current, [item.id]: id }))
            }
          />
        ))}
      />
      <Row
        label="Preço no PIX"
        items={items}
        numeric
        missing="Preço pendente"
        values={offers.map(
          (offer) => offer && formatBrlFromCents(offer.pixCents),
        )}
      />
      <Row
        label="Vendedor"
        items={items}
        missing="Desconhecido"
        values={offers.map((offer) => offer?.seller)}
      />
      {rows.map(([label, values]) => (
        <Row
          key={label}
          numeric={label === "Memória RAM" || label === "Armazenamento"}
          label={label}
          items={items}
          missing="Desconhecido"
          values={values}
        />
      ))}
    </tbody>
  );
}

function Specifications({ items }: { items: ResultItem[] }) {
  const build = useBuildAction();
  const actions = items.map((item) => build?.action(item, "table"));
  return (
    <tbody>
      <Row
        items={items}
        label="Categoria"
        values={items.map((item) =>
          optionLabel(
            "categoria",
            item.subcategory ?? item.category ?? item.kind,
          ),
        )}
      />
      <Row
        items={items}
        label="Marca"
        values={items.map((item) => item.brand)}
      />
      <Row
        items={items}
        label="Revisão"
        values={items.map((item) => item.hardwareRevision)}
      />
      <tr className="bg-surface-container-high">
        <th scope="row" className="sticky left-0 bg-inherit p-2">
          Preço no PIX{" "}
          {different(items.map((item) => item.pixCents?.toString())) && (
            <Difference />
          )}
        </th>
        {items.map((item) => (
          <td key={item.id} className="p-2 text-right wrap-anywhere">
            <ItemPrice item={item} variant="table" />
          </td>
        ))}
      </tr>
      <Row
        items={items}
        label="Loja"
        values={items.map((item) => item.store)}
      />
      <Row
        items={items}
        label="Vendedor"
        values={items.map((item) => item.seller)}
      />
      <TechnicalRows items={items} />
      <Row
        items={items}
        label="Descrição"
        values={items.map((item) => item.summary)}
      />
      <Row
        items={items}
        label="Compatibilidade"
        values={comparisonLabels(items, useEvaluation())}
      />
      <ActionRow label="Montagem" items={items} actions={actions} />
      <ActionRow
        label="Ofertas"
        items={items}
        actions={items.map((item) =>
          item.offerId ? <OfferButton key={item.id} item={item} /> : null,
        )}
      />
    </tbody>
  );
}
function TechnicalRows({ items }: { items: ResultItem[] }) {
  const category = items[0]?.category;
  const technical = new Set(
    peripheralFacets
      .filter(([, , categories]) =>
        categories.some((value) => value === category),
      )
      .map(([key]) => key),
  );
  return facetKeys.map((key) => (
    <Row
      items={items}
      key={key}
      missing={technical.has(key) ? "Não informado" : undefined}
      numeric={numericFacets.has(key)}
      label={groupLabels[key]}
      values={items.map((item) => item.attributes?.[key])}
    />
  ));
}
function Difference() {
  return <span className="block text-label-sm text-info">Diferença</span>;
}
function Row({ label, values, numeric, items, missing }: RowProps) {
  if (!missing && values.every((value) => value === undefined)) return null;
  const changed = different(missing ? values.map(comparisonKey) : values);
  return (
    <tr
      className={
        changed ? "bg-surface-container-high" : "bg-surface-container-low"
      }
    >
      <th
        scope="row"
        className="sticky left-0 border-t border-outline-variant bg-inherit p-2"
      >
        {label} {changed && <Difference />}
      </th>
      {items.map((item, index) => (
        <td
          key={item.id}
          className={`border-t border-outline-variant p-2 wrap-anywhere ${numeric ? "text-right font-mono text-mono-sm tabular-nums" : ""}`}
        >
          {values[index] ?? missing ?? "Pendente"}
        </td>
      ))}
    </tr>
  );
}
function ActionRow({ label, items, actions }: ActionRowProps) {
  if (!actions.some(Boolean)) return null;
  return (
    <tr>
      <th scope="row" className="sticky left-0 bg-surface-container-low p-2">
        {label}
      </th>
      {items.map((item, i) => (
        <td
          key={item.id}
          className="p-2"
          onFocus={(event) => reveal(event.target)}
        >
          {actions[i]}
        </td>
      ))}
    </tr>
  );
}
function comparisonKey(value?: string) {
  if (value === "Desconhecido") return;
  return value?.trim().toLowerCase().replace(/\s+/g, " ");
}
function different(values: (string | undefined)[]) {
  return new Set(values.filter((value) => value !== undefined)).size > 1;
}

function retainOfferFocus(select: HTMLSelectElement | null) {
  if (!select) return;
  return () => {
    if (document.activeElement === select) {
      select
        .closest<HTMLElement>('[role="region"]')
        ?.focus({ preventScroll: true });
    }
  };
}

function reveal(element: Element | null) {
  element?.scrollIntoView?.({
    block: "nearest",
    inline: "center",
    behavior: "instant",
  });
}

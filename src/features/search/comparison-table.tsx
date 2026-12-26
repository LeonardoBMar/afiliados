"use client";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { groupLabels, optionLabel } from "./facet-labels";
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
type RowProps = {
  items: ResultItem[];
  numeric?: boolean;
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
      if (focused instanceof HTMLButtonElement && node.contains(focused))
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
          Voltar à busca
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
                    onFocus={(event) =>
                      reveal(event.currentTarget.lastElementChild)
                    }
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
          <Specifications items={items} />
        </table>
      </div>
      {build?.notice}
    </div>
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
      {facetKeys.map((key) => (
        <Row
          items={items}
          key={key}
          numeric={numericFacets.has(key)}
          label={groupLabels[key]}
          values={items.map((item) => item.attributes?.[key])}
        />
      ))}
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
function Difference() {
  return <span className="block text-label-sm text-info">Diferença</span>;
}
function Row({ label, values, numeric, items }: RowProps) {
  if (values.every((value) => value === undefined)) return null;
  const changed = different(values);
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
          {values[index] ?? "Pendente"}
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
function different(values: (string | undefined)[]) {
  return new Set(values.filter((value) => value !== undefined)).size > 1;
}

function reveal(element: Element | null) {
  element?.scrollIntoView?.({
    block: "nearest",
    inline: "center",
    behavior: "instant",
  });
}

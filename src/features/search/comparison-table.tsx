"use client";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { groupLabels, optionLabel } from "./facet-labels";
import { searchUrl } from "./navigation";
import { OfferButton } from "./offer-panel";
import {
  comparisonLabels,
  useBuildAction,
  useEvaluation,
} from "./part-evaluation";
import { Illustration, ItemPrice } from "./product-summary";
import { facetKeys } from "./result-schemas";
import type { CommercialFilters, ResultItem } from "./result-schemas";
type ComparisonTableProps = {
  onReturn: () => void;
  items: ResultItem[];
  query: string;
  filters: CommercialFilters;
};
type RowProps = {
  numeric?: boolean;
  label: string;
  values: (string | undefined)[];
};
export function ComparisonTable({
  onReturn,
  items,
  query,
  filters,
}: ComparisonTableProps) {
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
        <h2 className="text-title-lg">Comparar modelos</h2>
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
                    href={searchUrl(query, item.id, item.revision, filters)}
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
        label="Categoria"
        values={items.map((item) =>
          optionLabel(
            "categoria",
            item.subcategory ?? item.category ?? item.kind,
          ),
        )}
      />
      <Row label="Marca" values={items.map((item) => item.brand)} />
      <Row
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
      <Row label="Loja" values={items.map((item) => item.store)} />
      {facetKeys.map((key) => (
        <Row
          key={key}
          numeric={[
            "capacidade",
            "video",
            "potencia",
            "diametro",
            "frequencia",
            "ram",
            "armazenamento",
            "taxa",
          ].includes(key)}
          label={groupLabels[key]}
          values={items.map((item) => item.attributes?.[key])}
        />
      ))}
      <Row label="Descrição" values={items.map((item) => item.summary)} />
      <Row
        label="Compatibilidade"
        values={comparisonLabels(items, useEvaluation())}
      />
      {actions.some(Boolean) && (
        <tr>
          <th
            scope="row"
            className="sticky left-0 bg-surface-container-low p-2"
          >
            Montagem
          </th>
          {items.map((item, i) => (
            <td
              className="p-2"
              key={item.id}
              onFocus={(event) => reveal(event.target)}
            >
              {actions[i]}
            </td>
          ))}
        </tr>
      )}
      <OfferRow items={items} />
    </tbody>
  );
}
function Difference() {
  return <span className="block text-label-sm text-info">Diferença</span>;
}
function Row({ label, values, numeric }: RowProps) {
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
      {values.map((value, index) => (
        <td
          key={index}
          className={`border-t border-outline-variant p-2 wrap-anywhere ${numeric ? "text-right font-mono text-mono-sm tabular-nums" : ""}`}
        >
          {value ?? "Pendente"}
        </td>
      ))}
    </tr>
  );
}
function OfferRow({ items }: { items: ResultItem[] }) {
  return (
    <>
      {items.some((item) => item.offerId) && (
        <tr>
          <th
            scope="row"
            className="sticky left-0 bg-surface-container-low p-2"
          >
            Ofertas
          </th>
          {items.map((item) => (
            <td
              key={item.id}
              className="p-2"
              onFocus={(event) => reveal(event.target)}
            >
              <OfferButton item={item} />
            </td>
          ))}
        </tr>
      )}
    </>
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

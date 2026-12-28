"use client";
import { X } from "lucide-react";
import { createContext, useContext, useReducer, useRef } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { focusWithinViewport } from "@/lib/focus";
import { recordSearchEvent } from "@/lib/search-metrics";
import { canCompare, reduceComparison } from "./comparison";
import { ComparisonTable } from "./comparison-table";
import { SearchNavigation } from "./presentation";
import { useSearchDialog } from "./use-search-dialog";
import type { CommercialFilters, ResultItem } from "./result-schemas";
import type { ReactNode, RefObject } from "react";
type CompareProductsProps = {
  children: ReactNode;
  available: ResultItem[];
  query: string;
  filters: CommercialFilters;
};
type CompareToggleProps = { item: ResultItem };
type Selection = { items: ResultItem[]; toggle: (item: ResultItem) => void };
const ComparisonContext = createContext<Selection | null>(null);

type ComparisonBarProps = Pick<CompareProductsProps, "filters" | "query"> & {
  items: ResultItem[];
  notice: string;
  onRemove: (item?: ResultItem) => void;
};
type SelectedModelsProps = {
  items: ResultItem[];
  first: RefObject<HTMLButtonElement | null>;
  onRemove: (item: ResultItem) => void;
};
export function CompareProducts({
  children,
  available,
  query,
  filters,
}: CompareProductsProps) {
  const [{ items: selected, notice }, dispatch] = useReducer(reduceComparison, {
    status: "ready",
    items: [],
    notice: "",
  });
  const items = selected.map((item): ResultItem => {
    if (item.kind !== "desktop") return item;
    const current = available.find((model) => model.id === item.id);
    if (current?.desktopComparison) return current;
    return {
      id: item.id,
      name: item.name,
      kind: item.kind,
      category: item.category,
    };
  });
  function toggle(item: ResultItem) {
    dispatch({
      type: items.some((model) => model.id === item.id) ? "remove" : "add",
      item,
    });
  }
  return (
    <ComparisonContext value={{ items, toggle }}>
      <SearchNavigation
        selected={items.map((item) => item.id)}
        onRestore={(ids) => dispatch({ type: "restore", ids, available })}
      />
      {children}
      {items.length > 0 && (
        <ComparisonBar
          query={query}
          filters={filters}
          items={items}
          notice={notice}
          onRemove={(item) =>
            dispatch(item ? { type: "remove", item } : { type: "clear" })
          }
        />
      )}
    </ComparisonContext>
  );
}
export function CompareToggle({ item }: CompareToggleProps) {
  const selection = useContext(ComparisonContext);
  if (!selection || !canCompare(item)) return null;
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-control text-label-md hover:bg-surface-container-high">
      <input
        id={controlId(item)}
        type="checkbox"
        className="size-5 accent-primary"
        checked={selection.items.some((model) => model.id === item.id)}
        onChange={() => selection.toggle(item)}
      />
      Comparar
      <span className="sr-only"> {modelLabel(item)}</span>
    </label>
  );
}
function ComparisonBar({
  items,
  notice,
  onRemove,
  query,
  filters,
}: ComparisonBarProps) {
  const { open, show, requestClose, dialog, titleId } = useSearchDialog();
  const first = useRef<HTMLButtonElement>(null);
  function remove(item?: ResultItem) {
    const origin = items[0];
    flushSync(() => onRemove(item));
    if (item && items.length > 1) first.current?.focus();
    else if (origin)
      focusWithinViewport(document.getElementById(controlId(origin)));
  }
  return (
    <>
      <section
        aria-label="Comparação de modelos"
        data-comparison-bar
        className="z-10 grid min-w-0 gap-1 rounded-lg border border-outline-control bg-surface-container-high p-2 text-label-md"
      >
        <SelectedModels items={items} first={first} onRemove={remove} />
        <div className="flex flex-wrap items-center justify-between gap-1">
          <span className="ml-10 sm:ml-0" role="status">
            {items.length} de 4
            <span className="sr-only"> modelos na comparação</span>
          </span>
          <button
            type="button"
            className="min-h-11 px-2 underline"
            aria-label="Limpar comparação"
            onClick={() => remove()}
          >
            Limpar
          </button>
          <Button
            size="sm"
            disabled={items.length < 2}
            aria-haspopup="dialog"
            onClick={(event) => {
              show(event.currentTarget);
              recordSearchEvent("comparison");
            }}
          >
            Comparar
          </Button>
        </div>
        <p role="alert" className="ml-10 text-label-sm empty:hidden sm:ml-0">
          {notice}
        </p>
      </section>
      <dialog
        {...dialog}
        data-build-host
        data-search-comparison
        className="fixed inset-0 m-auto max-h-dvh w-full max-w-5xl rounded-lg bg-surface-container-low text-on-surface"
      >
        {open && (
          <ComparisonTable
            titleId={titleId}
            onReturn={requestClose}
            items={items}
            query={query}
            filters={filters}
          />
        )}
      </dialog>
    </>
  );
}
function SelectedModels({ items, first, onRemove }: SelectedModelsProps) {
  return (
    <div className="flex min-w-0 gap-2 overflow-x-auto p-1">
      {items.map((item, index) => (
        <button
          type="button"
          key={item.id}
          ref={index === 0 ? first : undefined}
          className="flex min-h-9 max-w-48 shrink-0 items-center gap-1 rounded-control bg-surface px-2"
          aria-label={`Remover ${modelLabel(item)} da comparação`}
          onClick={() => onRemove(item)}
        >
          <span className="truncate">{item.name}</span>
          {item.hardwareRevision && (
            <span className="shrink-0">{item.hardwareRevision}</span>
          )}
          <X aria-hidden="true" size={16} className="shrink-0" />
        </button>
      ))}
    </div>
  );
}

function controlId(item: ResultItem) {
  return `comparar-${encodeURIComponent(item.id)}`;
}

function modelLabel(item: ResultItem) {
  return [item.name, item.hardwareRevision].filter(Boolean).join(" ");
}

"use client";
import { X } from "lucide-react";
import { createContext, useContext, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { focusWithinViewport } from "@/lib/focus";
import { addModel } from "./comparison";
import { ComparisonTable } from "./comparison-table";
import { useSearchDialog } from "./use-search-dialog";
import type { CommercialFilters, ResultItem } from "./result-schemas";
import type { ReactNode } from "react";
type CompareProductsProps = {
  children: ReactNode;
  query: string;
  filters: CommercialFilters;
};
type CompareToggleProps = { item: ResultItem };
type Selection = { items: ResultItem[]; toggle: (item: ResultItem) => void };
const ComparisonContext = createContext<Selection | null>(null);

type ComparisonBarProps = Omit<CompareProductsProps, "children"> & {
  items: ResultItem[];
  notice: string;
  onChange: (next: ResultItem[]) => void;
};
export function CompareProducts({
  children,
  query,
  filters,
}: CompareProductsProps) {
  const [items, setItems] = useState<ResultItem[]>([]);
  const [notice, setNotice] = useState("");
  function toggle(item: ResultItem) {
    const next = items.some((model) => model.id === item.id)
      ? items.filter((model) => model.id !== item.id)
      : addModel(items, item);
    if (typeof next === "string") {
      setNotice(next);
      return;
    }
    setItems(next);
    setNotice("");
  }
  return (
    <ComparisonContext value={{ items, toggle }}>
      {children}
      {items.length > 0 && (
        <ComparisonBar
          query={query}
          filters={filters}
          items={items}
          notice={notice}
          onChange={(next) => {
            setItems(next);
            setNotice("");
          }}
        />
      )}
    </ComparisonContext>
  );
}
export function CompareToggle({ item }: CompareToggleProps) {
  const selection = useContext(ComparisonContext);
  if (!selection || !item.category || item.kind === "configuration")
    return null;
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
      <span className="sr-only">
        {" "}
        {item.name} {item.hardwareRevision}
      </span>
    </label>
  );
}
function ComparisonBar({
  items,
  notice,
  onChange,
  query,
  filters,
}: ComparisonBarProps) {
  const { open, dialog, show } = useSearchDialog("comparison");
  const first = useRef<HTMLButtonElement>(null);
  function remove(item?: ResultItem) {
    const next = items.filter((model) => item && item.id !== model.id);
    const origin = items[0];
    flushSync(() => onChange(next));
    if (next.length > 0) first.current?.focus();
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
        <div className="flex min-w-0 gap-2 overflow-x-auto p-1">
          {items.map((item, index) => (
            <button
              key={item.id}
              ref={index === 0 ? first : undefined}
              className="flex min-h-9 max-w-48 shrink-0 items-center gap-1 rounded-control bg-surface px-2"
              aria-label={`Remover ${item.name} da comparação`}
              onClick={() => remove(item)}
            >
              <span className="truncate">{item.name}</span>
              <X aria-hidden="true" size={16} className="shrink-0" />
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-1">
          <span className="ml-10 sm:ml-0" role="status">
            {items.length} de 4
            <span className="sr-only"> modelos na comparação</span>
          </span>
          <button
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
            onClick={show}
          >
            Comparar
          </Button>
        </div>
        <p role="alert" className="ml-10 text-label-sm empty:hidden sm:ml-0">
          {notice}
        </p>
      </section>
      <dialog
        ref={dialog}
        data-search-comparison
        aria-label="Comparar modelos"
        onCancel={(event) => {
          event.preventDefault();
          history.back();
        }}
        className="fixed inset-0 m-auto max-h-dvh w-full max-w-5xl rounded-lg bg-surface-container-low text-on-surface"
      >
        {open && (
          <ComparisonTable items={items} query={query} filters={filters} />
        )}
      </dialog>
    </>
  );
}
function controlId(item: ResultItem) {
  return `comparar-${encodeURIComponent(item.id)}`;
}

"use client";
import { SlidersHorizontal, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { focusAndScroll } from "@/lib/focus";
import { resultCount } from "./facet-labels";
import { formSearch } from "./form-search";
import { listUrl } from "./navigation";
import { useFilterDraft } from "./use-filter-draft";
import { useSearchDialog } from "./use-search-dialog";
import type { FilterPreview } from "./result-schemas";
import type { ReactNode } from "react";
type MobileFiltersProps = {
  initial: FilterPreview;
  controls: (result: FilterPreview, mobile: boolean) => ReactNode;
};
export function MobileFilters({ initial, controls }: MobileFiltersProps) {
  const { open, show, requestClose, dialog, titleId } = useSearchDialog();
  const state = useFilterDraft(initial);
  const { draft, dirty, reset, update } = state;
  return (
    <>
      {!open && controls(initial, false)}
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={(event) => {
          reset();
          show(event.currentTarget);
        }}
        className="flex min-h-11 w-full items-center justify-between border-t border-outline-variant px-5 text-label-md lg:hidden"
      >
        Abrir filtros <SlidersHorizontal size={16} aria-hidden="true" />
      </button>
      <dialog
        {...dialog}
        data-search-filters
        className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-surface-container-low text-on-surface"
      >
        {open && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-outline-variant px-4">
              <h2 id={titleId} className="text-title-md">
                Filtros
              </h2>
              <button
                type="button"
                className="grid size-11 place-items-center"
                aria-label="Fechar filtros"
                onClick={requestClose}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div
              aria-busy={state.busy}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
              onClick={(event) => {
                const link =
                  event.target instanceof Element && event.target.closest("a");
                if (!link) return;
                event.preventDefault();
                if (
                  !state.busy &&
                  (!dirty || link.hasAttribute("data-clear-filters"))
                )
                  void update(link.search, link.hash);
              }}
              onChange={(event) => {
                if (
                  event.target instanceof HTMLInputElement &&
                  event.target.form
                )
                  state.edit();
              }}
              onSubmit={(event) => {
                event.preventDefault();
                if (!state.busy && event.target instanceof HTMLFormElement) {
                  void update(formSearch(event.target));
                }
              }}
            >
              {controls(draft, true)}
            </div>
            <Confirmation state={state} onRequestClose={requestClose} />
          </div>
        )}
      </dialog>
    </>
  );
}
function Confirmation({
  state,
  onRequestClose,
}: {
  state: ReturnType<typeof useFilterDraft>;
  onRequestClose: () => void;
}) {
  const router = useRouter();
  const [applying, startTransition] = useTransition();
  const { draft, busy, error, dirty, notice } = state;
  function applyFilters(button: HTMLButtonElement) {
    const url = listUrl(draft.query, draft.filters);
    if (url === window.location.pathname + window.location.search) {
      button
        .closest("dialog")
        ?.addEventListener("close", focusResults, { once: true });
      onRequestClose();
      return;
    }
    startTransition(() => router.replace(`${url}#resultados`));
  }
  return (
    <footer className="border-t border-outline-variant px-4 py-2">
      <span aria-live="polite" className="sr-only">
        {resultCount(draft.total)}
      </span>
      {notice && (
        <p role="status" className="text-label-sm">
          {notice}
        </p>
      )}
      <p role="status" className="text-label-sm">
        {busy || applying
          ? "Atualizando…"
          : error || (dirty ? "Aplique a faixa de preço para continuar." : "")}
      </p>
      <div className="flex items-center justify-between gap-2 text-label-md">
        <button type="button" className="min-h-11" onClick={onRequestClose}>
          Cancelar
        </button>
        <button
          type="button"
          disabled={applying || busy || dirty || error !== ""}
          className="min-h-11 rounded-control bg-primary px-3 text-on-primary disabled:border disabled:border-outline disabled:bg-disabled disabled:text-on-disabled"
          onClick={(event) => applyFilters(event.currentTarget)}
        >
          Ver {draft.total} {draft.total === 1 ? "produto" : "produtos"}
        </button>
      </div>
    </footer>
  );
}

function focusResults() {
  focusAndScroll(document.getElementById("resultados"), "start");
}

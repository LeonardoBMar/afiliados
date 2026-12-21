import { useState, useRef, useEffect, type ReactNode } from "react";
import { X, SlidersHorizontal } from "lucide-react";
import { filterPreviewSchema, type FilterPreview } from "./result-schemas";
import { listUrl } from "./navigation";
function useDraft(initial: FilterPreview) {
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const request = useRef<AbortController | null>(null);
  function reset() {
    request.current?.abort();
    setDraft(initial);
    setBusy(false);
    setError("");
    setDirty(false);
  }
  async function update(search: string) {
    request.current?.abort();
    const ctrl = new AbortController();
    request.current = ctrl;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/busca/filtros" + search, {
        signal: ctrl.signal,
      });
      if (!response.ok) throw new Error();
      const data = filterPreviewSchema.parse(await response.json());
      if (!ctrl.signal.aborted) {
        setDraft(data);
        setDirty(false);
      }
    } catch {
      if (!ctrl.signal.aborted)
        setError(
          "Não foi possível atualizar. Confira os filtros e tente novamente.",
        );
    } finally {
      if (!ctrl.signal.aborted) setBusy(false);
    }
  }
  return { draft, busy, error, dirty, setDirty, reset, update };
}
function useFilterDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (open) dialog.current?.showModal();
    function close() {
      dialog.current?.close();
      setOpen(false);
    }
    window.addEventListener("popstate", close);
    return () => window.removeEventListener("popstate", close);
  }, [open]);
  function show() {
    history.pushState({ searchFiltersOpen: true }, "", location.href);
    setOpen(true);
  }
  return { open, dialog, show };
}
function priceSearch(form: HTMLFormElement) {
  const params = new URLSearchParams();
  new FormData(form).forEach((value, key) => params.append(key, String(value)));
  return "?" + params;
}
type MobileFiltersProps = {
  initial: FilterPreview;
  controls: (result: FilterPreview, mobile: boolean) => ReactNode;
};
export function MobileFilters({ initial, controls }: MobileFiltersProps) {
  const { dialog, open, show } = useFilterDialog();
  const state = useDraft(initial);
  const { draft, dirty, setDirty, reset, update } = state;
  const cancel = () => history.back();
  return (
    <>
      {!open && controls(initial, false)}
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          reset();
          show();
        }}
        className="flex min-h-11 w-full items-center justify-between border-t border-outline-variant px-5 text-label-md lg:hidden"
      >
        Abrir filtros <SlidersHorizontal size={16} aria-hidden />
      </button>
      <dialog
        ref={dialog}
        data-search-filters
        aria-label="Filtros"
        onCancel={(e) => {
          e.preventDefault();
          cancel();
        }}
        className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-surface-container-low text-on-surface"
      >
        {open && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-outline-variant px-4">
              <h2 className="text-title-md">Filtros</h2>
              <button
                className="grid size-11 place-items-center"
                aria-label="Fechar filtros"
                onClick={cancel}
              >
                <X size={18} aria-hidden />
              </button>
            </div>
            <div
              inert={state.busy}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
              onClick={(event) => {
                const link =
                  event.target instanceof Element && event.target.closest("a");
                if (!link) return;
                event.preventDefault();
                if (!dirty || link.hasAttribute("data-clear-filters"))
                  void update(link.search);
              }}
              onChange={(event) => {
                if (
                  event.target instanceof HTMLInputElement &&
                  event.target.form
                )
                  setDirty(true);
              }}
              onSubmit={(event) => {
                event.preventDefault();
                if (event.target instanceof HTMLFormElement) {
                  void update(priceSearch(event.target));
                }
              }}
            >
              {controls(draft, true)}
            </div>
            <Confirmation state={state} cancel={cancel} />
          </div>
        )}
      </dialog>
    </>
  );
}
function Confirmation({
  state,
  cancel,
}: {
  state: ReturnType<typeof useDraft>;
  cancel: () => void;
}) {
  const { draft, busy, error, dirty } = state;
  return (
    <footer className="border-t border-outline-variant px-4 py-2">
      <p role="status" className="text-label-sm">
        {busy
          ? "Atualizando…"
          : error || (dirty ? "Aplique a faixa de preço para continuar." : "")}
      </p>
      <div className="flex items-center justify-between gap-2 text-label-md">
        <button className="min-h-11" onClick={cancel}>
          Cancelar
        </button>
        <button
          disabled={busy || dirty || !!error}
          className="min-h-11 rounded-control bg-primary px-3 text-on-primary disabled:opacity-60"
          onClick={() => location.replace(listUrl(draft.query, draft.filters))}
        >
          Ver {draft.total} {draft.total === 1 ? "produto" : "produtos"}
        </button>
      </div>
    </footer>
  );
}

import {
  useTransition,
  useState,
  useRef,
  useEffect,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { X, SlidersHorizontal } from "lucide-react";
import { filterPreviewSchema, type FilterPreview } from "./result-schemas";
import { listUrl } from "./navigation";
function useDraft(initial: FilterPreview) {
  const [draft, setDraft] = useState(initial);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const request = useRef<AbortController | null>(null);
  function reset() {
    request.current?.abort();
    setDraft(initial);
    setNotice("");
    setBusy(false);
    setError("");
    setDirty(false);
  }
  async function update(search: string, hash = "") {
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
        setNotice(
          hash === "#criterios-atualizados"
            ? "Removemos as especificações incompatíveis com a categoria selecionada."
            : "",
        );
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
  function edit() {
    request.current?.abort();
    setBusy(false);
    setDirty(true);
  }
  return { draft, notice, busy, error, dirty, edit, reset, update };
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
    if (location.hash.startsWith("#produto-"))
      history.replaceState(null, "", location.pathname + location.search);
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
  const { draft, dirty, reset, update } = state;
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
  const router = useRouter();
  const [applying, start] = useTransition();
  const { draft, busy, error, dirty, notice } = state;
  return (
    <footer className="border-t border-outline-variant px-4 py-2">
      <span aria-live="polite" className="sr-only">
        {draft.total} resultados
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
        <button className="min-h-11" onClick={cancel}>
          Cancelar
        </button>
        <button
          disabled={applying || busy || dirty || !!error}
          className="min-h-11 rounded-control bg-primary px-3 text-on-primary disabled:border disabled:border-outline disabled:bg-disabled disabled:text-on-disabled"
          onClick={() =>
            start(() => router.replace(listUrl(draft.query, draft.filters)))
          }
        >
          Ver {draft.total} {draft.total === 1 ? "produto" : "produtos"}
        </button>
      </div>
    </footer>
  );
}

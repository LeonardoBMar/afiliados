"use client";
import { Search, X } from "lucide-react";
import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useRef,
} from "react";
import { DesktopAccessContext } from "@/lib/desktop-access";
import { focusWithinViewport } from "@/lib/focus";
import { useHydrated } from "@/lib/use-hydrated";
import { SearchField } from "./search-field";
import type { useSearchDialog } from "./use-search-dialog";
export const GlobalSearchContext = createContext<ReturnType<
  typeof useSearchDialog
> | null>(null);

export function HeroSearch() {
  const { show, dialog } = useGlobalSearch();
  const hydrated = useHydrated();
  return (
    <div className="w-full max-w-2xl text-left">
      <div className="hidden md:block">
        <SearchField placement="home" />
      </div>
      <button
        type="button"
        aria-haspopup="dialog"
        id="busca-home-mobile"
        aria-controls={dialog.id}
        disabled={!hydrated}
        className="flex min-h-14 w-full items-center gap-2 rounded-control border border-outline-control bg-surface-container-low px-3 text-left text-body-md text-on-surface-variant disabled:cursor-not-allowed disabled:border-outline disabled:bg-disabled disabled:text-on-disabled md:hidden"
        onClick={(event) => show(event.currentTarget)}
      >
        <Search aria-hidden="true" size={20} />
        Buscar produtos ou jogos...
      </button>
    </div>
  );
}
export function GlobalSearch() {
  const access = useContext(DesktopAccessContext);
  const hydrated = useHydrated();
  const { open, show, dialog, requestClose, titleId } = useGlobalSearch();
  const button = useRef<HTMLButtonElement>(null);
  function activate(shortcut?: KeyboardEvent) {
    if (document.querySelector("dialog[open]")) return;
    shortcut?.preventDefault();
    const field = document.getElementById("campo-busca");
    if (
      field?.getClientRects().length &&
      (shortcut || window.location.pathname === "/busca")
    )
      return focusWithinViewport(field);
    const current = document.activeElement;
    if (
      current instanceof HTMLButtonElement &&
      current.id === "busca-home-mobile"
    )
      show(current);
    else if (button.current) show(button.current);
  }
  const shortcut = useEffectEvent(activate);
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (isShortcut(event)) shortcut(event);
    }
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (open)
      dialog.ref.current
        ?.querySelector<HTMLInputElement>("input[name=q]")
        ?.focus();
  }, [open, dialog.ref]);
  return (
    <>
      <button
        id="abrir-busca"
        aria-controls={dialog.id}
        disabled={!hydrated}
        ref={button}
        type="button"
        aria-label="Buscar peça..."
        aria-current={access?.section === "search" ? "location" : undefined}
        aria-keyshortcuts="Control+k Meta+k"
        className="inline-flex size-11 shrink-0 items-center justify-center gap-2 rounded-full border border-outline-control text-label-md hover:bg-surface-container-high disabled:cursor-not-allowed disabled:border-outline disabled:bg-disabled disabled:text-on-disabled aria-[current]:bg-surface-container-high aria-[current]:text-on-surface aria-[current]:underline xl:w-auto xl:px-4"
        onClick={() => activate()}
      >
        <Search aria-hidden="true" size={18} />
        <span className="hidden xl:inline">Buscar peça...</span>
      </button>
      <dialog
        {...dialog}
        data-global-search
        className="fixed inset-0 m-auto max-h-dvh w-full max-w-2xl overflow-y-auto overscroll-contain bg-surface p-4 text-on-surface max-md:h-dvh max-md:max-w-none md:rounded-lg md:p-6"
      >
        {open && (
          <>
            <div className="mb-3 flex items-center justify-between">
              <h2 id={titleId} className="text-title-lg">
                Buscar produtos ou jogos
              </h2>
              <button
                type="button"
                className="grid size-11 place-items-center rounded-full"
                aria-label="Fechar busca"
                onClick={requestClose}
              >
                <X aria-hidden="true" />
              </button>
            </div>
            <SearchField placement="dialog" />
          </>
        )}
      </dialog>
    </>
  );
}
function useGlobalSearch() {
  const search = useContext(GlobalSearchContext);
  if (!search) throw new Error("Busca global indisponível.");
  return search;
}
function isShortcut(event: KeyboardEvent) {
  return (
    (event.ctrlKey || event.metaKey) &&
    event.key.toLowerCase() === "k" &&
    !event.altKey &&
    !event.shiftKey &&
    !event.isComposing &&
    !event.defaultPrevented &&
    !(
      event.target instanceof HTMLElement &&
      event.target.closest("input,textarea,select,[contenteditable]")
    )
  );
}

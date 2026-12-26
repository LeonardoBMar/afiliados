"use client";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { selectionKey } from "@/lib/search-storage-keys";
import { searchUrl } from "./navigation";
import { positions, returnId, selectionActive } from "./selection";
import type { CommercialFilters } from "./result-schemas";
import type { SelectionEntry } from "./selection";
import type { ReactNode } from "react";
type SelectionGateProps = {
  filters: CommercialFilters;
  query: string;
  children: ReactNode;
};
type Session = {
  update: (changes: Pick<SelectionEntry, "mode" | "draft">) => void;
  entry: SelectionEntry;
  valid: () => boolean;
  // A Busca só compara a identidade da referência anterior à gravação.
  committed: (reference: object) => void;
  savedFrom?: object;
  finish: (preview?: ReactNode) => void;
};
const SessionContext = createContext<Session | null>(null);
export function useSelectionSession() {
  return useContext(SessionContext);
}
export function SelectionGate({
  filters,
  query,
  children,
}: SelectionGateProps) {
  const [entry, setEntry] = useState<SelectionEntry>();
  const [preview, setPreview] = useState<ReactNode>();
  const [savedFrom, setSavedFrom] = useState<object>();
  const router = useRouter();
  const live = useRef(false);
  const free = freeSearch(query, filters);
  useEffect(() => {
    if (!filters.origin || preview) return;
    const next = selectionActive(filters);

    if (!next) {
      router.replace(free);
      return;
    }
    live.current = true;
    const timer = window.setTimeout(() => {
      if (live.current) {
        live.current = false;
        router.replace(free);
      }
    }, next.expires - Date.now());
    const frame = requestAnimationFrame(() => setEntry(next));
    return () => {
      live.current = false;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [filters, free, router, preview]);
  if (!filters.origin) return children;
  if (preview) return preview;
  if (!entry) return <p role="status">Conferindo a origem da seleção…</p>;
  const destination = selectionDestination(entry);
  const { expires } = entry;
  function valid() {
    if (!live.current) return false;
    if (selectionActive(filters)?.expires === expires) return true;
    live.current = false;
    router.replace(free);
    return false;
  }
  function finish(next?: ReactNode) {
    if (!valid()) return;
    live.current = false;
    clearSelection();
    if (next) setPreview(next);
    else router.replace(destination);
  }
  function update(changes: Pick<SelectionEntry, "mode" | "draft">) {
    const next = updateSelection(filters, expires, changes);
    if (next) setEntry(next);
    else router.replace(free);
  }
  return (
    <SessionContext
      value={{
        entry,
        finish,
        update,
        valid,
        committed: setSavedFrom,
        savedFrom,
      }}
    >
      <button
        type="button"
        disabled={savedFrom !== undefined}
        className="min-h-11 underline"
        onClick={() => finish()}
      >
        Cancelar seleção · Voltar{" "}
        {entry.origin === "guiado" ? "ao Guiado" : "à Bancada"}
      </button>
      {children}
    </SessionContext>
  );
}

function updateSelection(
  filters: CommercialFilters,
  expires: number,
  changes: Pick<SelectionEntry, "mode" | "draft">,
) {
  const current = selectionActive(filters);
  if (!current || current.expires !== expires) return;
  const next = { ...current, ...changes };
  try {
    sessionStorage.setItem(selectionKey, JSON.stringify(next));
    return next;
  } catch {
    // Sem persistência, a seleção volta à busca livre.
  }
}
function clearSelection() {
  try {
    sessionStorage.removeItem(selectionKey);
  } catch {
    // A referência também não pode ser restaurada sem acesso ao armazenamento.
  }
}

function freeSearch(query: string, filters: CommercialFilters) {
  return searchUrl(query, undefined, undefined, {
    ...filters,
    origin: undefined,
  });
}
function selectionDestination(entry: SelectionEntry) {
  return entry.origin === "bancada" && entry.revision !== undefined
    ? `/bancada#posicao-${positions[entry.category]}`
    : `/design-system/minha-build#${returnId(entry)}`;
}

"use client";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { searchUrl } from "./navigation";
import { returnId, selectionActive, selectionKey } from "./selection";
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
  const router = useRouter();
  const free = searchUrl(query, undefined, undefined, {
    ...filters,
    origin: undefined,
  });
  useEffect(() => {
    if (!filters.origin || preview) return;
    const next = selectionActive(filters);

    if (!next) {
      router.replace(free);
      return;
    }
    const timer = window.setTimeout(
      () => router.replace(free),
      next.expires - Date.now(),
    );
    const frame = requestAnimationFrame(() => setEntry(next));
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [filters, free, router, preview]);
  if (!filters.origin) return children;
  if (preview) return preview;
  if (!entry) return <p role="status">Conferindo a origem da seleção…</p>;
  const id = returnId(entry);
  function finish(next?: ReactNode) {
    try {
      sessionStorage.removeItem(selectionKey);
    } catch {
      // Sem acesso ao armazenamento, a referência também não pode ser restaurada.
    }
    if (next) setPreview(next);
    else router.replace(`/design-system/minha-build#${id}`);
  }
  function update(changes: Pick<SelectionEntry, "mode" | "draft">) {
    const current = selectionActive(filters);
    if (current && current.expires === entry?.expires) {
      const next = { ...current, ...changes };
      try {
        sessionStorage.setItem(selectionKey, JSON.stringify(next));
        setEntry(next);
        return;
      } catch {
        // Sem persistência, a seleção volta à busca livre.
      }
    }
    router.replace(free);
  }
  return (
    <SessionContext value={{ entry, finish, update }}>
      <button
        type="button"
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

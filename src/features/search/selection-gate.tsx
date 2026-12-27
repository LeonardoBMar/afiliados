"use client";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { nativeEntryKey } from "@/lib/dialog-history";
import { guidedHistoryKey } from "@/lib/guided-storage-keys";
import { selectionKey } from "@/lib/search-storage-keys";
import { searchUrl } from "./navigation";
import { positions, returnId, selectionActive } from "./selection";
import type { CommercialFilters } from "./result-schemas";
import type { SelectionEntry } from "./selection";
import type { ReactNode } from "react";
type CancelProps = {
  disabled: boolean;
  origin: SelectionEntry["origin"];
  onCancel: () => void;
};
type SelectionGateProps = {
  filters: CommercialFilters;
  query: string;
  children: ReactNode;
  onCancelGuided?: (guided: NonNullable<SelectionEntry["guided"]>) => void;
};
type SavedSelection = { snapshot: object; row?: string };
type Session = {
  update: (changes: Pick<SelectionEntry, "mode" | "draft">) => void;
  entry: SelectionEntry;
  valid: () => boolean;
  // A Busca só compara a identidade da referência anterior à gravação.
  committed: (reference: SavedSelection) => void;
  savedFrom?: SavedSelection;
  finish: (preview?: ReactNode, row?: string) => void;
};
const SessionContext = createContext<Session | null>(null);
export function useSelectionSession() {
  return useContext(SessionContext);
}
export function SelectionGate(props: SelectionGateProps) {
  const { filters, query, children } = props;
  const [entry, setEntry] = useState<SelectionEntry>();
  const [preview, setPreview] = useState<ReactNode>();
  const [savedFrom, setSavedFrom] = useState<SavedSelection>();
  const router = useRouter();
  const live = useRef(false);
  const free = recoveryDestination(query, filters);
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
  const destination = selectionDestination(entry, savedFrom?.row);
  const { expires } = entry;
  function valid() {
    if (!live.current) return false;
    if (selectionActive(filters)?.expires === expires) return true;
    live.current = false;
    router.replace(free);
    return false;
  }
  function finish(next?: ReactNode, row?: string) {
    if (!valid()) return;
    live.current = false;
    clearSelection();
    setSavedFrom(undefined);
    setEntry(undefined);
    if (next) setPreview(next);
    else if (entry?.guided && row) router.replace(`/bancada#linha-${row}`);
    else if (entry?.guided) {
      props.onCancelGuided?.(entry.guided);
      returnToGuided(entry.guided, () => router.replace("/modo-guiado"));
    } else router.replace(destination);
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
      <CancelSelection
        disabled={!!savedFrom}
        origin={entry.origin}
        onCancel={() => finish()}
      />
      {children}
    </SessionContext>
  );
}

function CancelSelection({ disabled, origin, onCancel }: CancelProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      className="min-h-11 underline"
      onClick={onCancel}
    >
      Cancelar seleção · Voltar{" "}
      {origin === "guiado" ? "ao Guiado" : "à Bancada"}
    </button>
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

function recoveryDestination(query: string, filters: CommercialFilters) {
  const facets = { ...filters.facets };
  if (facets.categoria?.[0] === "peripheral") {
    delete facets.categoria;
    facets.tipo = ["peripheral"];
  }
  return searchUrl(query, undefined, undefined, {
    ...filters,
    facets,
    origin: undefined,
  });
}
function historyEntries() {
  const navigation: unknown = Reflect.get(window, "navigation");
  if (
    !navigation ||
    typeof navigation !== "object" ||
    !("entries" in navigation) ||
    typeof navigation.entries !== "function"
  )
    return;
  const entries: unknown = navigation.entries();
  return z
    .array(
      z.object({ key: z.string(), url: z.string().nullable(), index: z.int() }),
    )
    .safeParse(entries).data;
}
function returnToGuided(
  { key, query }: NonNullable<SelectionEntry["guided"]>,
  recover: () => void,
) {
  if (query && !nativeEntryKey() && z.uuidv4().safeParse(key).success) {
    history.replaceState(
      { [guidedHistoryKey]: key },
      "",
      `/modo-guiado${query}`,
    );
    location.reload();
    return;
  }
  const list = historyEntries() ?? [];
  const target = list.find((item) => item.key === key);
  const current = list.find((item) => item.key === nativeEntryKey());
  if (
    !current ||
    !target ||
    target.index >= current.index ||
    !target.url ||
    new URL(target.url).pathname !== "/modo-guiado"
  )
    return recover();
  history.go(target.index - current.index);
}
function selectionDestination(entry: SelectionEntry, row?: string) {
  if (entry.origin !== "bancada" || entry.revision === undefined)
    return `/design-system/minha-build#${returnId(entry)}`;
  return row
    ? `/bancada#linha-${row}`
    : `/bancada#posicao-${positions[entry.category]}`;
}

"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { searchesKey } from "@/lib/search-storage-keys";
import { listUrl } from "./navigation";
import { readRecent, rememberSearch } from "./recent-searches";
import type { CommercialFilters } from "./result-schemas";
import type { ReactNode } from "react";
export const ClearHistoryContext = createContext<
  ((clear: () => void) => ReactNode) | null
>(null);
const groups = [
  {
    title: "Categorias",
    terms: ["Placa de vídeo", "Processador", "Mouse", "SSD"],
  },
  { title: "Jogos", terms: ["CS2", "Valorant"] },
  {
    title: "Sugestões da equipe",
    terms: ["RTX 4060", "SSD 1 TB", "Mouse até 200"],
  },
];
type SearchStartProps = { filters?: CommercialFilters };
type GroupProps = SearchStartProps & { title: string; terms: string[] };
export function SearchStart({ filters }: SearchStartProps) {
  const [recent, setRecent] = useState(readRecent);
  useEffect(() => {
    function refresh(event: StorageEvent) {
      if (event.key === null || event.key === searchesKey)
        setRecent(readRecent());
    }
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  const clear = useContext(ClearHistoryContext);
  return (
    <div className="grid gap-4 rounded-lg border border-outline-variant bg-surface-container-low p-4 text-left">
      {recent.length > 0 && (
        <Group title="Buscas recentes" terms={recent} filters={filters} />
      )}
      {clear?.(() => setRecent([]))}
      {groups.map((group) => (
        <Group
          key={group.title}
          title={group.title}
          terms={group.terms.filter((term) => !recent.includes(term))}
          filters={filters}
        />
      ))}
      <a
        className="w-fit py-2 text-label-lg underline"
        href={listUrl("", filters)}
      >
        Explorar todos os produtos
      </a>
    </div>
  );
}
function Group({ title, terms, filters }: GroupProps) {
  if (!terms.length) return null;
  return (
    <div>
      <p className="text-label-md text-on-surface-variant">{title}</p>
      <div className="flex flex-wrap gap-x-4">
        {terms.map((term) => (
          <a
            className="inline-flex min-h-11 min-w-0 items-center text-body-md wrap-anywhere hover:underline"
            key={term}
            href={listUrl(term, filters)}
            onClick={() => rememberSearch(term)}
          >
            {term}
          </a>
        ))}
      </div>
    </div>
  );
}

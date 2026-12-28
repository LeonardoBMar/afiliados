"use client";
import Link from "next/link";
import { createContext, useContext, useSyncExternalStore } from "react";
import { fullCategoryLabels } from "@/features/catalog/category-labels";
import { gameLabels } from "@/features/catalog/profile-labels";
import { DesktopAccessContext, DesktopScope } from "@/lib/desktop-access";
import { subscribeLocalData } from "@/lib/search-storage-keys";
import { listUrl } from "./navigation";
import { readRecent, recentSnapshot, rememberSearch } from "./recent-searches";
import type { CommercialFilters } from "./result-schemas";
import type { ReactNode } from "react";
export const ClearHistoryContext = createContext<ReactNode>(null);
const groups = [
  {
    title: "Categorias",
    terms: [
      fullCategoryLabels.graphics,
      fullCategoryLabels.cpu,
      fullCategoryLabels.mouse,
      fullCategoryLabels.ssd,
    ],
  },
  { title: "Jogos", terms: Object.values(gameLabels) },
  {
    title: "Sugestões da equipe",
    terms: ["RTX 4060", "SSD 1 TB", "Mouse até 200"],
  },
];
type SearchStartProps = {
  filters?: CommercialFilters;
  onNavigate?: () => void;
};
type GroupProps = SearchStartProps & { title: string; terms: string[] };
export function SearchStart({ filters, onNavigate }: SearchStartProps) {
  const recent = readRecent(
    useSyncExternalStore(subscribeLocalData, recentSnapshot, () => null),
  );
  const clear = useContext(ClearHistoryContext);
  return (
    <div className="grid gap-4 rounded-lg border border-outline-variant bg-surface-container-low p-4 text-left">
      {recent.length > 0 && (
        <Group
          title="Buscas recentes"
          terms={recent}
          filters={filters}
          onNavigate={onNavigate}
        />
      )}
      {clear}
      {!filters?.origin && (
        <DesktopScope>
          <CatalogShortcuts onNavigate={onNavigate} />
        </DesktopScope>
      )}
      {groups.map((group) => (
        <Group
          key={group.title}
          title={group.title}
          terms={group.terms.filter((term) => !recent.includes(term))}
          filters={filters}
          onNavigate={onNavigate}
        />
      ))}
      <Link
        replace={!!onNavigate}
        onNavigate={onNavigate}
        className="w-fit py-2 text-label-lg underline"
        href={listUrl("", filters?.origin ? filters : undefined)}
      >
        Explorar todos os produtos
      </Link>
    </div>
  );
}
function CatalogShortcuts({
  onNavigate,
}: Pick<SearchStartProps, "onNavigate">) {
  const desktop = useContext(DesktopAccessContext);
  const shortcuts = [
    { label: "PCs montados", href: desktop?.href },
    { label: "Ofertas", href: listUrl("", { offersOnly: true }) },
  ];
  return shortcuts.map(
    ({ label, href }) =>
      href && (
        <Link
          key={label}
          className="w-fit py-2 text-label-lg underline"
          href={href}
          replace={!!onNavigate}
          onNavigate={onNavigate}
        >
          {label}
        </Link>
      ),
  );
}

function Group({ title, terms, filters, onNavigate }: GroupProps) {
  if (!terms.length) return null;
  return (
    <div>
      <p className="text-label-md text-on-surface-variant">{title}</p>
      <div className="flex flex-wrap gap-x-4">
        {terms.map((term) => (
          <Link
            replace={!!onNavigate}
            onNavigate={onNavigate}
            className="inline-flex min-h-11 min-w-0 items-center text-body-md wrap-anywhere hover:underline"
            key={term}
            href={listUrl(term, filters)}
            onClick={() => rememberSearch(term)}
          >
            {term}
          </Link>
        ))}
      </div>
    </div>
  );
}

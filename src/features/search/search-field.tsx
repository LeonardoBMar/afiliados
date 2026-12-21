"use client";
import { Search, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { focusWithinViewport } from "@/lib/focus";
import { formatBrlFromCents } from "@/lib/format-currency";
import { filterParams, listUrl } from "./navigation";
import { rememberSearch } from "./recent-searches";
import { SearchStart } from "./search-start";
import { choose, useSearchField } from "./use-search-field";
import type { CommercialFilters, SearchOption } from "./result-schemas";
import type { SuggestionSchedulerState } from "./suggestion-scheduler";
const placeholders = {
  home: "Buscar placa de vídeo, mouse, PC ou jogo...",
  dialog: "Buscar produtos ou jogos...",
  results: "Buscar placa de vídeo, processador, mouse, jogo…",
};
type OptionListProps = {
  id: string;
  items: readonly SearchOption[];
  active: number;
  onSelect: (o: SearchOption) => void;
};
type SearchFieldProps = {
  placement?: "home" | "dialog" | "results";
  initial?: string;
  filters?: CommercialFilters;
};
type SearchInputProps = {
  field: ReturnType<typeof useSearchField>;
  placement: SearchFieldProps["placement"];
  onFocus: () => void;
};
export function SearchField({
  initial = "",
  filters,
  placement = "results",
}: SearchFieldProps) {
  const [focused, setFocused] = useState(false);

  const field = useSearchField(initial, filters);
  const { id, items, active, value } = field;
  const onNavigate =
    placement === "dialog"
      ? () => field.input.current?.closest("dialog")?.close()
      : undefined;
  return (
    <form
      action="/busca"
      role="search"
      onSubmit={() => rememberSearch(value)}
      onKeyDown={(event) => {
        if (
          event.key !== "Escape" ||
          event.nativeEvent.isComposing ||
          placement === "dialog"
        )
          return;
        event.preventDefault();
        field.close();
        focusWithinViewport(field.input.current);
        setFocused(false);
      }}
      className="grid grid-cols-1 gap-2"
      onBlur={(event) => {
        if (
          event.relatedTarget &&
          !event.currentTarget.contains(event.relatedTarget)
        ) {
          setFocused(false);
          field.close();
        }
      }}
    >
      {Array.from(filterParams(filters), ([name, value]) => (
        <input
          key={`${name}:${value}`}
          type="hidden"
          name={name}
          value={value}
        />
      ))}
      <SearchInput
        field={field}
        placement={placement}
        onFocus={() => setFocused(true)}
      />
      {focused && !value.trim() && (
        <SearchStart onNavigate={onNavigate} filters={filters} />
      )}
      <SuggestionStatus state={field.state} onRetry={field.retry} />
      {items.length > 0 && (
        <>
          <OptionList
            id={id}
            items={items}
            active={active}
            onSelect={(option) => choose(option, value, filters)}
          />
          <Link
            replace={!!onNavigate}
            onNavigate={onNavigate}
            onClick={() => rememberSearch(value)}
            href={listUrl(value, filters)}
            className="w-fit py-2 text-label-lg underline"
          >
            Ver todos os resultados
          </Link>
        </>
      )}
    </form>
  );
}
function SearchInput({ field, placement, onFocus }: SearchInputProps) {
  const home = placement === "home";
  const { id, input, items, active, value } = field;
  return (
    <div className="flex items-center gap-1 rounded-lg border border-outline-control bg-surface-container-low py-1 pr-3 pl-1 inset-shadow-specular focus-within:border-on-surface">
      {home ? (
        <Search aria-hidden="true" className="mx-3 shrink-0" />
      ) : (
        <button
          type="submit"
          aria-label="Buscar"
          className="grid size-11 shrink-0 place-items-center rounded-md text-on-surface-variant hover:text-on-surface"
        >
          <Search size={22} aria-hidden="true" />
        </button>
      )}
      <input
        id={placement === "dialog" ? "busca-dialogo" : "campo-busca"}
        onFocus={onFocus}
        onClick={onFocus}
        ref={input}
        className="min-h-11 min-w-0 flex-1 rounded-sm bg-transparent px-1 text-body-lg placeholder:text-on-surface-variant"
        aria-label="Buscar produtos ou jogos"
        autoComplete="off"
        name="q"
        placeholder={placeholders[placement ?? "results"]}
        value={value}
        maxLength={160}
        role="combobox"
        readOnly={!field.state}
        aria-autocomplete="list"
        aria-expanded={items.length > 0}
        aria-controls={items.length > 0 ? id : undefined}
        aria-activedescendant={items[active] ? `${id}-${active}` : undefined}
        onKeyDown={field.keyDown}
        onChange={(event) => field.update(event.currentTarget.value)}
      />
      {value && (
        <button
          type="button"
          className="grid size-11 place-items-center rounded-md text-on-surface-variant hover:text-on-surface"
          aria-label="Limpar pesquisa"
          disabled={!field.state}
          onClick={() => {
            field.clear();
            onFocus();
          }}
        >
          <X size={18} aria-hidden="true" />
        </button>
      )}
      {home ? <Button type="submit">Buscar</Button> : <EscapeHint />}
    </div>
  );
}
function OptionList({ id, items, active, onSelect }: OptionListProps) {
  useEffect(() => {
    if (active >= 0)
      document
        .getElementById(`${id}-${active}`)
        ?.scrollIntoView({ block: "nearest" });
  }, [id, active]);
  return (
    <ul
      id={id}
      role="listbox"
      aria-label="Sugestões"
      className="max-h-64 overflow-y-auto rounded-control border border-outline bg-surface-container-low p-2"
    >
      {items.map((item, i) => (
        <li
          key={`${item.kind}:${item.id}`}
          role="option"
          id={`${id}-${i}`}
          aria-selected={active === i}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onSelect(item)}
          className="flex min-h-11 cursor-pointer scroll-mt-24 scroll-mb-2 flex-wrap items-center gap-2 rounded-control px-3 py-2 hover:bg-surface-container aria-selected:bg-surface-container-high aria-selected:outline-2 aria-selected:-outline-offset-2 aria-selected:outline-info"
        >
          {items[i - 1]?.group !== item.group && (
            <span className="w-full text-label-md text-on-surface-variant">
              {item.group}
            </span>
          )}
          {item.thumbnail && (
            <Image
              src={item.thumbnail}
              alt=""
              width={36}
              height={36}
              className="size-9 object-contain"
            />
          )}
          <span className="min-w-0 flex-1 wrap-anywhere">{item.label}</span>
          {item.pixCents !== undefined && (
            <span className="font-mono text-mono-sm tabular-nums">
              {formatBrlFromCents(item.pixCents)}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
function SuggestionStatus({
  state,
  onRetry,
}: {
  state?: SuggestionSchedulerState<SearchOption>;
  onRetry: () => void;
}) {
  const messages = {
    loading: "Buscando sugestões…",
    empty: "Nenhuma sugestão encontrada.",
    error: "Sugestões indisponíveis.",
    ready: "Use as setas para percorrer as sugestões.",
    idle: "",
    debouncing: "",
  };
  return (
    <div
      role="status"
      className="text-body-sm text-on-surface-variant empty:sr-only"
    >
      {state && messages[state.status]}
      {state?.status === "error" && (
        <Button size="sm" tone="neutral" onClick={onRetry}>
          Tentar novamente
        </Button>
      )}
    </div>
  );
}
function EscapeHint() {
  return (
    <kbd
      aria-hidden="true"
      className="hidden rounded-sm border border-outline-variant bg-surface-container-high px-2 py-1 font-mono text-mono-xs text-on-surface-variant sm:block"
    >
      ESC
    </kbd>
  );
}

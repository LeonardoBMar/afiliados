"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { focusWithinViewport } from "@/lib/focus";
import { formatBrlFromCents } from "@/lib/format-currency";
import {
  createSuggestionScheduler,
  type SuggestionScheduler,
  type SuggestionSchedulerState,
} from "./suggestion-scheduler";
import {
  optionSchema,
  type CommercialFilters,
  type SearchOption,
} from "./result-schemas";
import { listUrl, filterParams, searchUrl } from "./navigation";

async function requestOptions(
  query: string,
  signal: AbortSignal,
  filters?: CommercialFilters,
): Promise<unknown> {
  const params = filterParams(filters);
  params.set("q", query);
  const response = await fetch("/api/busca/sugestoes?" + params, {
    signal,
    cache: "no-store",
  });
  if (!response.ok) throw Error("Falha na consulta de sugestões");
  return response.json();
}

function useSuggestions(filters?: CommercialFilters) {
  const scheduler = useRef<SuggestionScheduler<SearchOption> | null>(null);
  const [state, setState] = useState<SuggestionSchedulerState<SearchOption>>();
  const [active, highlight] = useState(-1);
  useEffect(() => {
    const current = createSuggestionScheduler({
      query: (term, signal) => requestOptions(term, signal, filters),
      itemSchema: optionSchema,
      onStateChange: (next) => {
        setState(next);
        highlight(-1);
      },
    });
    scheduler.current = current;
    // Publica o estado inicial sem disparar uma consulta para o termo restaurado.
    current.clear();
    return () => current.dispose();
  }, [filters]);
  return { state, active, highlight, scheduler };
}

function choose(
  option: SearchOption,
  query: string,
  filters?: CommercialFilters,
) {
  const detail = option.kind === "product" || option.kind === "configuration";
  if (detail && window.location.pathname === "/busca") {
    window.history.replaceState(null, "", listUrl(query, filters));
  }
  window.location.assign(
    detail
      ? searchUrl(query, option.id, option.revision, filters)
      : listUrl(option.label, filters),
  );
}

function OptionList({
  id,
  items,
  active,
  select,
}: {
  id: string;
  items: readonly SearchOption[];
  active: number;
  select: (o: SearchOption) => void;
}) {
  useEffect(() => {
    if (active >= 0)
      document
        .getElementById(id + "-" + active)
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
          key={item.kind + item.id}
          role="option"
          id={id + "-" + i}
          aria-selected={active === i}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => select(item)}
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
          {item.pixCents && (
            <span className="font-mono text-mono-sm tabular-nums">
              {formatBrlFromCents(item.pixCents)}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

function useSearchField(initial: string, filters?: CommercialFilters) {
  const [value, setValue] = useState(initial);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const { state, active, highlight, scheduler } = useSuggestions(filters);
  const items = state?.items ?? [];
  function move(step: number) {
    highlight(
      active < 0 && step < 0
        ? items.length - 1
        : (active + step + items.length) % items.length,
    );
  }
  function keyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    const selected = items[active];
    if (event.key === "Enter" && selected) {
      event.preventDefault();
      choose(selected, value, filters);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      scheduler.current?.clear();
      focusWithinViewport(input.current);
    }
    if (!items.length || !["ArrowDown", "ArrowUp"].includes(event.key)) return;
    event.preventDefault();
    move(event.key === "ArrowDown" ? 1 : -1);
  }
  function clear() {
    setValue("");
    scheduler.current?.clear();
    input.current?.focus();
  }
  function retry() {
    input.current?.focus();
    scheduler.current?.retry();
  }
  function update(text: string) {
    focusWithinViewport(input.current);
    setValue(text);
    scheduler.current?.update(text);
  }
  return {
    id,
    input,
    state,
    items,
    active,
    value,
    keyDown,
    clear,
    retry,
    update,
    close: () => scheduler.current?.clear(),
  };
}

type SearchFieldProps = { initial?: string; filters?: CommercialFilters };
export function SearchField({ initial = "", filters }: SearchFieldProps) {
  const field = useSearchField(initial, filters);
  const { id, input, items, active, value } = field;
  return (
    <form
      action="/busca"
      role="search"
      className="grid grid-cols-1 gap-2"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) field.close();
      }}
    >
      {Array.from(filterParams(filters), ([name, value]) => (
        <input key={name + value} type="hidden" name={name} value={value} />
      ))}
      <div className="flex items-center gap-1 rounded-lg border border-outline-control bg-surface-container-low py-1 pr-3 pl-1 inset-shadow-specular focus-within:border-on-surface">
        <button
          type="submit"
          aria-label="Buscar"
          className="grid size-11 shrink-0 place-items-center rounded-md text-on-surface-variant hover:text-on-surface"
        >
          <Search size={22} aria-hidden />
        </button>
        <input
          id="campo-busca"
          ref={input}
          className="min-h-11 min-w-0 flex-1 rounded-sm bg-transparent px-1 text-body-lg placeholder:text-on-surface-variant"
          aria-label="Buscar produtos ou jogos"
          autoComplete="off"
          name="q"
          placeholder="Buscar placa de vídeo, processador, mouse, jogo…"
          value={value}
          maxLength={160}
          role="combobox"
          readOnly={!field.state}
          aria-autocomplete="list"
          aria-expanded={!!items.length}
          aria-controls={items.length ? id : undefined}
          aria-activedescendant={items[active] ? id + "-" + active : undefined}
          onKeyDown={field.keyDown}
          onChange={(event) => field.update(event.target.value)}
        />
        {value && (
          <button
            type="button"
            className="grid size-11 place-items-center rounded-md text-on-surface-variant hover:text-on-surface"
            aria-label="Limpar pesquisa"
            disabled={!field.state}
            onClick={field.clear}
          >
            <X size={18} aria-hidden />
          </button>
        )}
        <EscapeHint />
      </div>
      <SuggestionStatus state={field.state} retry={field.retry} />
      {items.length > 0 && (
        <>
          <OptionList
            id={id}
            items={items}
            active={active}
            select={(option) => choose(option, value, filters)}
          />
          <a
            href={listUrl(value, filters)}
            className="w-fit py-2 text-label-lg underline"
          >
            Ver todos os resultados
          </a>
        </>
      )}
    </form>
  );
}

function SuggestionStatus({
  state,
  retry,
}: {
  state?: SuggestionSchedulerState<SearchOption>;
  retry: () => void;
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
        <Button size="sm" tone="neutral" onClick={retry}>
          Tentar novamente
        </Button>
      )}
    </div>
  );
}
function EscapeHint() {
  return (
    <kbd
      aria-hidden
      className="hidden rounded-sm border border-outline-variant bg-surface-container-high px-2 py-1 font-mono text-mono-xs text-on-surface-variant sm:block"
    >
      ESC
    </kbd>
  );
}

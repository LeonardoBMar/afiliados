"use client";

import { useEffect, useId, useRef, useState } from "react";
import { focusWithinViewport } from "@/lib/focus";
import { readJson } from "@/lib/http";
import { rememberProduct } from "@/lib/product-navigation";
import { filterParams, listUrl, searchUrl } from "./navigation";
import { rememberSearch } from "./recent-searches";
import { optionSchema } from "./result-schemas";
import { createSuggestionScheduler } from "./suggestion-scheduler";
import type { CommercialFilters, SearchOption } from "./result-schemas";
import type {
  SuggestionScheduler,
  SuggestionSchedulerState,
} from "./suggestion-scheduler";
import type { KeyboardEvent } from "react";

async function requestOptions(
  query: string,
  signal: AbortSignal,
  filters?: CommercialFilters,
): Promise<unknown> {
  const params = filterParams(filters);
  params.set("q", query);
  return readJson(`/api/busca/sugestoes?${params}`, { signal });
}

function useSuggestions(filters?: CommercialFilters) {
  const scheduler = useRef<SuggestionScheduler<SearchOption>>(null);
  const [state, setState] = useState<SuggestionSchedulerState<SearchOption>>();
  const [active, setActive] = useState(-1);
  useEffect(() => {
    const current = createSuggestionScheduler({
      query: (term, signal) => requestOptions(term, signal, filters),
      itemSchema: optionSchema,
      onStateChange: (next) => {
        setState(next);
        setActive(-1);
      },
    });
    scheduler.current = current;
    // Publica o estado inicial sem disparar uma consulta para o termo restaurado.
    current.clear();
    return () => current.dispose();
  }, [filters]);
  return { state, active, setActive, scheduler };
}

export function choose(
  option: SearchOption,
  query: string,
  filters?: CommercialFilters,
) {
  const detail = option.kind === "product" || option.kind === "configuration";
  rememberSearch(detail ? query : option.label);
  if (detail && window.location.pathname === "/busca") {
    window.history.replaceState(null, "", listUrl(query, filters));
  }
  if (option.kind === "product") {
    window.location.assign(rememberProduct(option.id, listUrl(query, filters)));
    return;
  }
  window.location.assign(
    detail
      ? searchUrl(query, option.id, option.revision, filters)
      : listUrl(option.label, filters),
  );
}

export function useSearchField(initial: string, filters?: CommercialFilters) {
  const [value, setValue] = useState(initial);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const { state, active, setActive, scheduler } = useSuggestions(filters);
  const items = state?.items ?? [];
  function move(step: number) {
    setActive(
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
    close() {
      return scheduler.current?.clear();
    },
  };
}

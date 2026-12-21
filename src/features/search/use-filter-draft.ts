"use client";
import { useEffect, useRef, useState } from "react";
import { requestJson } from "@/lib/http";
import { filterPreviewSchema } from "./result-schemas";
import type { FilterPreview } from "./result-schemas";
type Draft = {
  draft: FilterPreview;
  notice: string;
  status: "idle" | "editing" | "loading" | "error";
  dirty: boolean;
};
function initialDraft(draft: FilterPreview): Draft {
  return { draft, notice: "", status: "idle", dirty: false };
}
export function useFilterDraft(initial: FilterPreview) {
  const [state, setState] = useState(() => initialDraft(initial));
  const request = useRef<AbortController>(null);
  useEffect(() => () => request.current?.abort(), []);
  function reset() {
    request.current?.abort();
    setState(initialDraft(initial));
  }
  async function update(search: string, hash = "") {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    setState((current) => ({ ...current, status: "loading" }));
    try {
      const draft = await requestJson(
        `/api/busca/filtros${search}`,
        filterPreviewSchema,
        { signal },
      );
      if (signal.aborted) return;
      const notice =
        hash === "#criterios-atualizados"
          ? "Removemos as especificações incompatíveis com a categoria selecionada."
          : "";
      setState({ ...initialDraft(draft), notice });
    } catch {
      if (!signal.aborted)
        setState((current) => ({ ...current, status: "error" }));
    }
  }
  function edit() {
    request.current?.abort();
    setState((current) => ({ ...current, status: "editing", dirty: true }));
  }
  return {
    ...state,
    busy: state.status === "loading",
    error:
      state.status === "error"
        ? "Não foi possível atualizar. Confira os filtros e tente novamente."
        : "",
    edit,
    reset,
    update,
  };
}

"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { focusWithinViewport } from "@/lib/focus";
import { Button } from "@/components/ui/button";
import { buildKey } from "./storage";
import {
  prepareRemoval,
  removeLocalData,
  searchesKey,
  type Removal,
  type Scope,
} from "./local-data";

function subscribe(refresh: () => void) {
  window.addEventListener("storage", refresh);
  return () => window.removeEventListener("storage", refresh);
}

function availability() {
  try {
    const build = localStorage.getItem(buildKey) !== null;
    const searches = localStorage.getItem(searchesKey) !== null;
    return build
      ? searches
        ? "both"
        : "build"
      : searches
        ? "searches"
        : "none";
  } catch {
    return "blocked";
  }
}

function description({ scope, count, recovery, build }: Removal) {
  if (scope === "searches")
    return "Apagar apenas as buscas locais? A montagem e o tema serão mantidos.";
  const models = count === 1 ? "1 modelo" : `${count} modelos`;
  const detail = recovery
    ? `Remover ${models} da Minha Build e apagar o registro original, inclusive dados que não puderam ser lidos.`
    : `Remover ${models} da Minha Build.`;
  const impact =
    scope === "all"
      ? "A limpeza também apaga as buscas, o tema e os dados do Modo Guiado desta aba. A página será recarregada."
      : "As buscas e o tema serão mantidos.";
  return build === null
    ? "Apagar as buscas, o tema e os dados do Modo Guiado desta aba e recarregar a página?"
    : `${detail} ${impact}`;
}

const unavailable =
  "Não foi possível acessar todos os dados. Confira as permissões e os dados do site nas configurações do navegador.";
type ControlProps = { themeCookie: string; onClear?: () => void };
function useLocalDataRemoval({ themeCookie, onClear }: ControlProps) {
  const data = useSyncExternalStore(subscribe, availability, () => undefined);
  const [request, setRequest] = useState<Removal>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const origin = useRef<Scope | undefined>(undefined);
  const group = useRef<HTMLDivElement>(null);
  const question = useRef<HTMLParagraphElement>(null);
  const status = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (request) question.current?.focus();
    else if (message) focusWithinViewport(status.current);
    else if (origin.current) {
      const button = group.current?.querySelector<HTMLButtonElement>(
        `[data-scope="${origin.current}"]`,
      );
      focusWithinViewport(button ?? group.current);
    }
  }, [request, message]);

  function start(scope: Scope) {
    setMessage("");
    try {
      origin.current = scope;
      setRequest(prepareRemoval(scope));
    } catch {
      setMessage(unavailable);
    }
  }
  async function confirm(removal: Removal) {
    setBusy(true);
    try {
      const result = await removeLocalData(removal, themeCookie);
      if (result === "changed")
        return setMessage(
          "Os dados mudaram em outra aba. Confira os dados restantes antes de tentar novamente.",
        );
      if (removal.scope === "all" || removal.recovery)
        return window.location.reload();
      if (removal.scope === "build") onClear?.();
      setMessage(
        removal.scope === "build" ? "Montagem apagada." : "Buscas apagadas.",
      );
    } catch {
      setMessage(unavailable);
    } finally {
      setRequest(undefined);
      setBusy(false);
    }
  }
  return {
    data,
    request,
    setRequest,
    message,
    busy,
    group,
    question,
    status,
    start,
    confirm,
  };
}

export function LocalDataControls(props: ControlProps) {
  const {
    data,
    request,
    setRequest,
    message,
    busy,
    group,
    question,
    status,
    start,
    confirm,
  } = useLocalDataRemoval(props);
  function option(scope: Scope, label: string) {
    return (
      <Button tone="neutral" data-scope={scope} onClick={() => start(scope)}>
        {label}
      </Button>
    );
  }
  if (!data) return null;
  if (data === "blocked") return <p role="status">{unavailable}</p>;
  return (
    <div className="space-y-gutter-sm text-on-surface [&_button]:scroll-mt-28">
      {request ? (
        <div
          className="space-y-gutter-sm"
          onKeyDown={(event) => {
            if (!busy && event.key === "Escape") setRequest(undefined);
          }}
        >
          <p tabIndex={-1} ref={question} className="scroll-mt-28 rounded-sm">
            {description(request)}
          </p>
          <div className="flex flex-wrap gap-gutter-xs">
            <Button
              tone="neutral"
              disabled={busy}
              onClick={() => setRequest(undefined)}
            >
              Cancelar
            </Button>
            <Button
              tone="danger"
              disabled={busy}
              onClick={() => void confirm(request)}
            >
              Confirmar limpeza
            </Button>
          </div>
        </div>
      ) : (
        <div
          ref={group}
          tabIndex={-1}
          className="flex scroll-mt-28 flex-wrap gap-gutter-xs"
        >
          {(data === "build" || data === "both") &&
            option("build", "Limpar montagem")}
          {(data === "searches" || data === "both") &&
            option("searches", "Limpar buscas")}
          {option("all", "Limpar dados locais")}
        </div>
      )}
      <p
        ref={status}
        role="status"
        tabIndex={-1}
        className="scroll-mt-28 rounded-sm"
      >
        {message}
      </p>
    </div>
  );
}

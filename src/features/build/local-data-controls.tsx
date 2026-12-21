"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { focusWithinViewport } from "@/lib/focus";
import { searchesKey } from "@/lib/search-storage-keys";
import { prepareRemoval, removeLocalData } from "./local-data";
import { buildKey } from "./storage";
import type { Removal, Scope } from "./local-data";
const unavailable =
  "Não foi possível acessar todos os dados. Confira as permissões e os dados do site nas configurações do navegador.";
type ControlProps = {
  searchesOnly?: boolean;
  themeCookie: string;
  onClear?: () => void;
};
type ClearOptionsProps = {
  removal: ReturnType<typeof useLocalDataRemoval>;
  searchesOnly?: boolean;
};
type ClearOptionProps = {
  scope: Scope;
  label: string;
  onSelect: (scope: Scope) => void;
};
export function LocalDataControls(props: ControlProps) {
  const removal = useLocalDataRemoval(props);
  const { data, request, busy, question, status, message } = removal;

  if (
    !data ||
    (props.searchesOnly && !message && (data === "none" || data === "build"))
  )
    return null;
  if (data === "blocked") return <p role="status">{unavailable}</p>;
  return (
    <div className="space-y-gutter-sm text-on-surface [&_button]:scroll-mt-28">
      {request ? (
        <div
          className="space-y-gutter-sm"
          onKeyDown={(event) => {
            if (!busy && event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              removal.setRequest(undefined);
            }
          }}
        >
          <p tabIndex={-1} ref={question} className="scroll-mt-28 rounded-sm">
            {description(request)}
          </p>
          <div className="flex flex-wrap gap-gutter-xs">
            <Button
              tone="neutral"
              disabled={busy}
              onClick={() => removal.setRequest(undefined)}
            >
              Cancelar
            </Button>
            <Button
              tone="danger"
              disabled={busy}
              onClick={() => void removal.confirm(request)}
            >
              Confirmar limpeza
            </Button>
          </div>
        </div>
      ) : (
        <ClearOptions removal={removal} searchesOnly={props.searchesOnly} />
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
function ClearOptions({ removal, searchesOnly }: ClearOptionsProps) {
  const { start, data, group } = removal;
  return (
    <div
      ref={group}
      tabIndex={-1}
      className="flex scroll-mt-28 flex-wrap gap-gutter-xs"
    >
      {!searchesOnly && (data === "build" || data === "both") && (
        <ClearOption scope="build" label="Limpar montagem" onSelect={start} />
      )}
      {(data === "searches" || data === "both") && (
        <ClearOption scope="searches" label="Limpar buscas" onSelect={start} />
      )}
      {!searchesOnly && (
        <ClearOption scope="all" label="Limpar dados locais" onSelect={start} />
      )}
    </div>
  );
}
function ClearOption({ scope, label, onSelect }: ClearOptionProps) {
  return (
    <Button tone="neutral" data-scope={scope} onClick={() => onSelect(scope)}>
      {label}
    </Button>
  );
}
function subscribe(refresh: () => void) {
  window.addEventListener("storage", refresh);
  return () => window.removeEventListener("storage", refresh);
}
function availability() {
  try {
    const build = localStorage.getItem(buildKey) !== null;
    const searches = localStorage.getItem(searchesKey) !== null;
    if (build) return searches ? "both" : "build";
    return searches ? "searches" : "none";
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
function useLocalDataRemoval({
  themeCookie,
  onClear,
  searchesOnly,
}: ControlProps) {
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
      if (removal.scope === "build" || searchesOnly) onClear?.();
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

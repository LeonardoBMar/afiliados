"use client";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { recognizedFacets } from "./facets";
import { EvaluationContext } from "./part-evaluation";
import { SearchResults } from "./results";
import { selectionPage } from "./selection";
import { useSelectionSession } from "./selection-gate";
import type { SearchResult } from "./result-schemas";
import type { SelectionMode as Mode } from "./selection";
import type { ContextType, ReactNode } from "react";
type SelectionResultsProps = {
  result: SearchResult;
  selection: NonNullable<ContextType<typeof EvaluationContext>>;
  children: ReactNode;
};

export function SelectionResults({
  result,
  selection,
  children,
}: SelectionResultsProps) {
  const session = useSelectionSession();
  if (!session) return null;
  const { entry, update } = session;
  function setMode(mode: Mode) {
    update({ mode });
  }
  const mode = entry.mode ?? "priority";
  const recognized = recognizedFacets(result.criteria);

  const page = selectionPage(
    result,
    mode,
    (item) => selection.assess(item.id).status === "compatible",
  );
  const filtered = mode === "only";
  return (
    <EvaluationContext value={selection}>
      <div className="min-w-0 space-y-3 lg:col-start-2">
        <section
          aria-label="Seleção de peça"
          className="space-y-3 rounded-lg border border-outline-control bg-surface-container-low p-4"
        >
          {children}
          {(recognized.tipo ||
            (recognized.categoria &&
              recognized.categoria !== entry.category)) && (
            <p role="status">
              A posição continua fixa. Cancele a seleção para pesquisar em outra
              categoria.
            </p>
          )}
          <CompatibilityFilter mode={mode} onChange={setMode} />
        </section>
        {filtered && !page.items.length ? (
          <p role="status">
            Nenhum produto com compatibilidade confirmada.{" "}
            <button
              type="button"
              className="underline"
              onClick={() => setMode("all")}
            >
              Mostrar todas as opções
            </button>
          </p>
        ) : (
          <SearchResults result={page} />
        )}
      </div>
    </EvaluationContext>
  );
}
function CompatibilityFilter({
  mode,
  onChange,
}: {
  mode: Mode;
  onChange: (mode: Mode) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [confirm, setConfirm] = useState(false);
  function choose(value: Mode) {
    if (confirm) trigger.current?.focus();
    setConfirm(false);
    onChange(value);
  }
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          tone="neutral"
          className="aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-on-primary"
          aria-pressed={mode === "priority"}
          onClick={() => choose("priority")}
        >
          Priorizar compatíveis
        </Button>
        <Button
          size="sm"
          tone="neutral"
          className="aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-on-primary"
          aria-pressed={mode === "all"}
          onClick={() => choose("all")}
        >
          Explorar alternativas
        </Button>
        <Button
          size="sm"
          tone="neutral"
          className="aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-on-primary"
          aria-pressed={mode === "only"}
          onClick={() => setConfirm(!confirm)}
          ref={trigger}
          aria-expanded={confirm}
        >
          Mostrar somente compatíveis
        </Button>
      </div>
      {confirm && (
        <div className="space-y-2">
          <p role="status">Ocultar também as peças sem verificação completa?</p>
          <Button
            onClick={() => {
              choose("only");
            }}
          >
            Confirmar filtro
          </Button>{" "}
          <Button tone="neutral" onClick={() => choose(mode)}>
            Manter resultados
          </Button>
        </div>
      )}
    </>
  );
}

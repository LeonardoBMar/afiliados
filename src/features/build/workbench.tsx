"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { cycleDialogFocus, focusWithinViewport } from "@/lib/focus";
import { useBuildDemoEdits } from "./development-build";
import { RestoreRecommendation } from "./restore-recommendation";
import { useDiagnosis } from "./use-diagnosis";
import { useWorkbenchEditor } from "./use-workbench-editor";
import { Findings } from "./workbench-diagnosis";
import { WorkbenchOptions } from "./workbench-options";
import { Costs, secondary, Summary } from "./workbench-summary";
import { unpriced, WorkbenchTable } from "./workbench-table";
import type { BuildSnapshot } from "./local-store";
import type { Diagnosis } from "./workbench-diagnosis";
import type { ComponentType, ReactNode } from "react";
type WorkbenchProps = {
  QuickView: ComponentType<{
    modelId: string;
    onClose: () => void;
    children?: ReactNode;
  }>;
};
type PanelProps = {
  id?: string;
  report?: Diagnosis;
  names: Map<string, string>;
  onClose: () => void;
};
type BoardProps = WorkbenchProps & {
  edits: NonNullable<ReturnType<typeof useBuildDemoEdits>>;
  onRefresh: () => void;
};
type MessagesProps = {
  snapshot: BuildSnapshot;
  report: Diagnosis | null | undefined;
  onRetry: () => void;
  onRefresh: () => void;
};
type WorkbenchControlsProps = {
  edits: BoardProps["edits"];
  report?: Diagnosis;
  onCheck: () => void;
};
export function Workbench({ QuickView }: WorkbenchProps) {
  const edits = useBuildDemoEdits();
  if (!edits) return <p role="status">Carregando a montagem…</p>;
  return (
    <Board
      edits={edits}
      QuickView={QuickView}
      onRefresh={() => void edits.getStore()?.refresh()}
    />
  );
}
function CheckPanel({ id, report, names, onClose }: PanelProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <dialog
      ref={(node) => {
        if (node && !node.open) node.showModal();
        dialog.current = node;
      }}
      onClose={onClose}
      onKeyDown={cycleDialogFocus}
      aria-labelledby="checks-title"
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto bg-surface-container p-5 text-on-surface sm:max-w-110"
    >
      <button
        type="button"
        className={secondary}
        onClick={() => dialog.current?.close()}
      >
        Fechar diagnóstico
      </button>
      <h2 id="checks-title" className="my-4 text-title-lg">
        {id
          ? (names.get(id) ?? "Componente da montagem")
          : "Diagnóstico da montagem"}
      </h2>
      {report ? (
        <Findings report={report} modelId={id} names={names} />
      ) : (
        <p>Diagnóstico indisponível</p>
      )}
    </dialog>
  );
}
function Messages({ snapshot, report, onRetry, onRefresh }: MessagesProps) {
  const { build, prices, warning, recovery } = snapshot;
  return (
    <div className="space-y-2 text-body-sm text-on-surface-variant">
      <p>Simulação · Dados e preços de demonstração.</p>
      {warning && <p role="alert">{warning}</p>}
      {recovery && <p role="status">{recovery}</p>}
      {!build.items.length && (
        <p>
          Começando do zero?{" "}
          <Link className="text-info underline" href="/modo-guiado">
            Experimente o Modo Guiado
          </Link>
        </p>
      )}
      {prices.status === "loading" && <p role="status">Conferindo preços…</p>}
      {prices.status === "unavailable" && (
        <p role="alert">
          Preços indisponíveis.{" "}
          <button type="button" className="underline" onClick={onRefresh}>
            Conferir novamente
          </button>
        </p>
      )}
      {report === null && (
        <button className={secondary} type="button" onClick={onRetry}>
          Tentar diagnóstico novamente
        </button>
      )}
      {build.items.length > 0 && report === undefined && (
        <p role="status">Verificando compatibilidade…</p>
      )}
      {report && <Coverage report={report} />}
    </div>
  );
}
function Coverage({ report }: { report: Diagnosis }) {
  return (
    <p
      role="status"
      className="rounded-control border border-outline-variant bg-surface-container-low p-4 text-on-surface"
    >
      {report.summary.conflicts}{" "}
      {report.summary.conflicts === 1 ? "conflito" : "conflitos"} ·{" "}
      {report.composition.complete
        ? "Composição completa"
        : "Composição incompleta"}
      {report.summary.partial && " · Cobertura parcial"}
    </p>
  );
}
function Board({ edits, QuickView, onRefresh }: BoardProps) {
  const { snapshot } = edits;
  const editor = useWorkbenchEditor(edits);
  const { build, prices } = snapshot;
  const { report, retry: onRetry } = useDiagnosis(build);
  const [preview, setPreview] = useState<{
    id: string;
    trigger: HTMLButtonElement;
  }>();
  const [panel, setPanel] = useState<{ id?: string }>();
  const available = prices.status === "available" ? prices : undefined;
  const items = available ? available.items : unpriced(snapshot, report);
  const names = new Map(
    items.map((item) => [item.modelId, item.name ?? "Modelo indisponível"]),
  );
  const summary = {
    full:
      available?.combined.status === "total" &&
      report?.composition.complete === true,
    prices: available,
    report: report || undefined,
    budget: build.budgetCents,
    onCheck: () => setPanel({}),
  };
  return (
    <div
      tabIndex={-1}
      id="workbench"
      onFocusCapture={(event) => revealControl(event.target)}
      className="scroll-mt-28 space-y-6"
    >
      <Summary {...summary} />

      <Messages
        snapshot={snapshot}
        report={report}
        onRefresh={onRefresh}
        onRetry={onRetry}
      />
      <WorkbenchControls
        edits={edits}
        report={summary.report}
        onCheck={summary.onCheck}
      />
      <WorkbenchTable
        editor={editor}
        items={items}
        report={summary.report}
        onPreview={(id, trigger) => setPreview({ id, trigger })}
        onCheck={(id) => setPanel({ id })}
      />
      <Costs {...summary} />
      {panel && (
        <CheckPanel
          id={panel.id}
          report={summary.report}
          names={names}
          onClose={() => {
            setPanel(undefined);
            restoreFocus();
          }}
        />
      )}
      {preview && (
        <QuickView
          modelId={preview.id}
          onClose={() => {
            setPreview(undefined);
            restoreFocus(preview.id, preview.trigger);
          }}
        >
          {report && (
            <PreviewChecks report={report} id={preview.id} names={names} />
          )}
        </QuickView>
      )}
    </div>
  );
}
function WorkbenchControls({ edits, report, onCheck }: WorkbenchControlsProps) {
  const { snapshot, edit, open, busy, noticeTarget, feedback } = edits;
  const base = snapshot.build;
  return (
    <>
      <WorkbenchOptions
        snapshot={snapshot}
        busy={busy}
        full={report?.composition.complete === true}
        onBudget={(budgetCents, trigger) =>
          edit(
            { type: "budget", budgetCents },
            { base, onConfirmation: () => open(trigger) },
          )
        }
        onClear={(trigger) =>
          edit({ type: "clear" }, { base, onConfirmation: () => open(trigger) })
        }
        onCheck={report ? onCheck : undefined}
      >
        {base.origin && (
          <RestoreRecommendation
            key={`origin-${base.editRevision}`}
            edits={edits}
          />
        )}
      </WorkbenchOptions>
      <div
        data-bench-feedback
        className="fixed inset-x-4 bottom-16 z-30 ml-auto max-w-md empty:hidden md:bottom-4"
      >
        <div ref={noticeTarget} />
        {feedback && (
          <p role="status" className="bg-surface-container p-3">
            {feedback}
          </p>
        )}
      </div>
    </>
  );
}
function PreviewChecks({
  report,
  id,
  names,
}: Pick<PanelProps, "report" | "id" | "names">) {
  return (
    report && (
      <details>
        <summary className="cursor-pointer py-3 text-label-lg">
          Compatibilidade
        </summary>
        <Findings report={report} modelId={id} names={names} />
      </details>
    )
  );
}
function restoreFocus(id?: string, trigger?: HTMLButtonElement) {
  const active = document.activeElement;
  if (
    active &&
    active !== document.body &&
    active.getClientRects().length &&
    !active.closest("dialog:not([open])")
  )
    return;
  const replacement = Array.from(
    document.querySelectorAll<HTMLButtonElement>("button[data-preview]"),
  ).find((button) => button.dataset.preview === id);
  if (trigger?.isConnected) trigger.focus({ preventScroll: true });
  else focusWithinViewport(replacement ?? document.getElementById("workbench"));
}
function revealControl(target: HTMLElement) {
  if (
    !target.matches("button,input,a,summary,select,tbody,tr") ||
    target.closest(
      "dialog,[data-bench-feedback],[data-bench-cost],[data-bench-summary]",
    )
  )
    return;
  requestAnimationFrame(() => {
    if (document.activeElement !== target) return;
    const summary = document.querySelector("[data-bench-summary]");
    const top =
      summary && getComputedStyle(summary).position === "sticky"
        ? summary.getBoundingClientRect().bottom
        : 88;
    const bottom = Math.min(
      ...Array.from(
        document.querySelectorAll("[data-bench-feedback],[data-bench-cost]"),
        (el) => {
          const bounds = el.getBoundingClientRect();
          return bounds.height ? bounds.top : innerHeight;
        },
      ),
      innerHeight,
    );
    const rect = target.getBoundingClientRect();
    if (rect.top < top + 4 || rect.bottom > bottom - 4)
      window.scrollBy(0, (rect.top + rect.bottom - top - bottom) / 2);
  });
}

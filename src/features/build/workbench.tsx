"use client";
import { Zap } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { FragmentFocus } from "@/components/fragment-focus";
import { cycleDialogFocus, focusWithinViewport } from "@/lib/focus";
import { formatBrlFromCents } from "@/lib/format-currency";
import { useBuildDemoEdits } from "./development-build";
import { useDiagnosis } from "./use-diagnosis";
import { Findings, states } from "./workbench-diagnosis";
import { unpriced, WorkbenchTable } from "./workbench-table";
import type { BuildSnapshot } from "./local-store";
import type { Diagnosis } from "./workbench-diagnosis";
import type { Prices } from "./workbench-table";
import type { ComponentType, ReactNode } from "react";
type WorkbenchProps = {
  QuickView: ComponentType<{
    modelId: string;
    onClose: () => void;
    children?: ReactNode;
  }>;
};
type SummaryProps = {
  full: boolean;
  prices?: Prices;
  report?: Diagnosis;
  budget?: number;
  onCheck: () => void;
};
type PanelProps = {
  id?: string;
  report?: Diagnosis;
  names: Map<string, string>;
  onClose: () => void;
};
type BoardProps = WorkbenchProps & {
  snapshot: BuildSnapshot;
  onRefresh: () => void;
};
const secondary =
  "inline-flex min-h-11 items-center justify-center rounded-control border border-outline bg-surface-container-low px-4 text-label-md hover:border-primary";
type MessagesProps = {
  snapshot: BuildSnapshot;
  report: Diagnosis | null | undefined;
  onRetry: () => void;
  onRefresh: () => void;
};
export function Workbench({ QuickView }: WorkbenchProps) {
  const edits = useBuildDemoEdits();
  if (!edits) return <p role="status">Carregando a montagem…</p>;
  return (
    <Board
      snapshot={edits.snapshot}
      QuickView={QuickView}
      onRefresh={() => void edits.getStore()?.refresh()}
    />
  );
}
function Consumption({ report }: Pick<SummaryProps, "report">) {
  const power = report?.evidence.power;
  const nominal = power?.nominal;
  const demand = power?.demand;
  const watts = demand?.coverage === "complete" ? demand.watts : undefined;
  return (
    <div className="flex items-center gap-2 text-body-sm">
      <Zap className="text-info" aria-hidden="true" size={22} />
      <div>
        Consumo estimado
        <p className="font-mono">
          {watts === undefined ? "Não verificado" : `${watts} W`}
          {nominal && "value" in nominal && ` / ${nominal.value} W`}
        </p>
      </div>
    </div>
  );
}
function Summary({ prices, report, budget, onCheck, full }: SummaryProps) {
  const total = prices?.combined;

  return (
    <section
      data-bench-summary
      aria-label="Resumo da montagem"
      className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-outline-variant bg-surface-container/95 px-5 py-4 backdrop-blur-xl md:sticky md:top-24 md:z-10"
    >
      {report ? (
        <button
          type="button"
          onClick={onCheck}
          className="flex min-h-11 items-center gap-2 text-label-lg hover:underline"
        >
          <span
            className={
              report.summary.conflicts
                ? "size-2.5 rounded-full bg-error"
                : "size-2.5 rounded-full bg-info"
            }
          />
          Diagnóstico da montagem · {states[report.summary.status]}
        </button>
      ) : (
        <span className="text-label-lg">Montar peça por peça</span>
      )}
      <Consumption report={report} />
      {budget !== undefined && (
        <span>Orçamento do PC · {formatBrlFromCents(budget)}</span>
      )}
      <div className="md:ml-auto md:text-right">
        <p className="text-label-sm text-on-surface-variant">
          {full ? "Total da Bancada" : "Subtotal no PIX"}
        </p>
        <strong className="font-mono text-mono-lg">
          {total ? formatBrlFromCents(total.knownCents) : "—"}
        </strong>
      </div>
      <a href="#custos" className={secondary}>
        Ver resumo
      </a>
    </section>
  );
}
function Amounts({ prices, full }: Pick<SummaryProps, "prices" | "full">) {
  return (
    <>
      {" "}
      {(["pc", "peripherals", "accessories", "combined"] as const).map(
        (key) => {
          const total = prices?.[key];
          const labels = {
            pc: "PC",
            peripherals: "Periféricos",
            accessories: "Acessórios",
            combined: full ? "Total no PIX" : "Subtotal conhecido",
          };
          return (
            <div
              key={key}
              className="flex justify-between gap-3 last-of-type:border-t last-of-type:border-outline-variant last-of-type:pt-3"
            >
              <span>{labels[key]}</span>
              <strong className="font-mono">
                {total && total.status !== "empty"
                  ? formatBrlFromCents(total.knownCents)
                  : "—"}
              </strong>
            </div>
          );
        },
      )}
    </>
  );
}
function Costs({ prices, report, budget, onCheck, full }: SummaryProps) {
  const pending = prices?.combined.pending ?? 0;
  return (
    <section
      id="custos"
      tabIndex={-1}
      aria-label="Resumo financeiro"
      className="ml-auto w-full max-w-md scroll-mt-60 space-y-3 rounded-lg border border-outline-variant bg-surface-container-low p-5 text-body-sm"
    >
      <FragmentFocus sectionIds={["custos"]} />
      <h2 className="text-title-md">Resumo financeiro</h2>
      <Amounts prices={prices} full={full} />
      {budget !== undefined && (
        <p>Orçamento do PC · {formatBrlFromCents(budget)}</p>
      )}
      {pending > 0 && <p>Preços pendentes · {pending}</p>}
      {report && (
        <button className="min-h-11 underline" type="button" onClick={onCheck}>
          Compatibilidade · {states[report.summary.status]}
        </button>
      )}
      <MobileCosts
        prices={prices}
        report={report}
        budget={budget}
        full={full}
        onCheck={onCheck}
      />
    </section>
  );
}
function MobileCosts({ prices, report, budget, full, onCheck }: SummaryProps) {
  const pending = prices?.combined.pending;
  return (
    <details
      data-bench-cost
      className="fixed inset-x-0 bottom-0 z-30 max-h-dvh overflow-auto border-t border-outline-variant bg-surface-container px-4 pb-3 open:pb-16 md:hidden"
    >
      <summary className="cursor-pointer py-4 pl-12 text-label-md">
        {full ? "Total" : "Subtotal"}{" "}
        {prices ? formatBrlFromCents(prices.combined.knownCents) : "—"} ·{" "}
        {prices
          ? `${pending} ${pending === 1 ? "preço pendente" : "preços pendentes"}`
          : "Sem cotação"}
      </summary>
      <Amounts prices={prices} full={full} />
      <Consumption report={report} />
      {budget !== undefined && (
        <p>Orçamento do PC · {formatBrlFromCents(budget)}</p>
      )}
      <a
        href="#custos"
        onClick={(event) =>
          event.currentTarget.closest("details")?.removeAttribute("open")
        }
        className={secondary}
      >
        Ver custos e orçamento
      </a>
      {report && (
        <button type="button" className={secondary} onClick={onCheck}>
          Diagnóstico · {states[report.summary.status]}
        </button>
      )}
    </details>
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
function Board({ snapshot, QuickView, onRefresh }: BoardProps) {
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
    <div tabIndex={-1} id="workbench" className="scroll-mt-28 space-y-6">
      <Summary {...summary} />

      <Messages
        snapshot={snapshot}
        report={report}
        onRefresh={onRefresh}
        onRetry={onRetry}
      />
      <WorkbenchTable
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
            <details>
              <summary className="cursor-pointer py-3 text-label-lg">
                Compatibilidade
              </summary>
              <Findings report={report} modelId={preview.id} names={names} />
            </details>
          )}
        </QuickView>
      )}
    </div>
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

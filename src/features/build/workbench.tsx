"use client";
import { Zap } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { cycleDialogFocus } from "@/lib/focus";
import { formatBrlFromCents } from "@/lib/format-currency";
import { useBuildDemoEdits } from "./development-build";
import { useDiagnosis } from "./use-diagnosis";
import { Findings, states } from "./workbench-diagnosis";
import { WorkbenchTable } from "./workbench-table";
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
  refresh: () => void;
};
const secondary =
  "inline-flex min-h-11 items-center justify-center rounded-control border border-outline bg-surface-container-low px-4 text-label-md hover:border-primary";
type MessagesProps = {
  snapshot: BuildSnapshot;
  report: Diagnosis | null | undefined;
  retry: () => void;
  refresh: () => void;
};
export function Workbench({ QuickView }: WorkbenchProps) {
  const edits = useBuildDemoEdits();
  if (!edits) return <p role="status">Carregando a montagem…</p>;
  return (
    <Board
      snapshot={edits.snapshot}
      QuickView={QuickView}
      refresh={() => void edits.getStore()?.refresh()}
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
function Summary({ prices, report, budget, onCheck }: SummaryProps) {
  const total = prices?.combined;
  const full = total?.status === "total" && report?.composition.complete;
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
function Costs({ prices, report, budget, onCheck }: SummaryProps) {
  const pending = prices?.combined.pending ?? 0;
  return (
    <section
      id="custos"
      aria-label="Resumo financeiro"
      className="ml-auto w-full max-w-md scroll-mt-60 space-y-3 rounded-lg border border-outline-variant bg-surface-container-low p-5 text-body-sm"
    >
      <h2 className="text-title-md">Resumo financeiro</h2>
      {(["pc", "peripherals", "accessories", "combined"] as const).map(
        (key) => {
          const total = prices?.[key];
          const labels = {
            pc: "PC",
            peripherals: "Periféricos",
            accessories: "Acessórios",
            combined:
              report?.composition.complete && total?.status === "total"
                ? "Total no PIX"
                : "Subtotal conhecido",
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
      {budget !== undefined && (
        <p>Orçamento do PC · {formatBrlFromCents(budget)}</p>
      )}
      {pending > 0 && <p>Preços pendentes · {pending}</p>}
      {report && (
        <button className="min-h-11 underline" type="button" onClick={onCheck}>
          Compatibilidade · {states[report.summary.status]}
        </button>
      )}
      <details
        data-bench-cost
        className="fixed inset-x-0 bottom-0 z-10 max-h-dvh overflow-auto border-t border-outline-variant bg-surface-container px-4 pb-3 open:pb-16 md:hidden"
      >
        <summary className="cursor-pointer py-4 pl-12 text-label-md">
          Subtotal{" "}
          {prices ? formatBrlFromCents(prices.combined.knownCents) : "—"} ·{" "}
          {pending} {pending === 1 ? "preço pendente" : "preços pendentes"}
        </summary>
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
    </section>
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
        {id ? names.get(id) : "Diagnóstico da montagem"}
      </h2>
      {report ? (
        <Findings report={report} modelId={id} names={names} />
      ) : (
        <p>Diagnóstico indisponível</p>
      )}
    </dialog>
  );
}
function Messages({ snapshot, report, retry, refresh }: MessagesProps) {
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
          <button type="button" className="underline" onClick={refresh}>
            Conferir novamente
          </button>
        </p>
      )}
      {report === null && (
        <button className={secondary} type="button" onClick={retry}>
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
function Board({ snapshot, QuickView, refresh }: BoardProps) {
  const { build, prices } = snapshot;
  const { report, retry } = useDiagnosis(build);
  const [preview, setPreview] = useState<{
    id: string;
    trigger: HTMLButtonElement;
  }>();
  const [panel, setPanel] = useState<{ id?: string }>();
  const available = prices.status === "available" ? prices : undefined;
  const names = new Map(
    available?.items.map((item) => [
      item.modelId,
      item.name ?? "Modelo indisponível",
    ]),
  );
  const summary = {
    prices: available,
    report: report ?? undefined,
    budget: build.budgetCents,
    onCheck: () => setPanel({}),
  };
  return (
    <div className="space-y-6">
      <Summary {...summary} />

      <Messages
        snapshot={snapshot}
        report={report}
        refresh={refresh}
        retry={retry}
      />
      {!available && build.items.length > 0 ? (
        <ul className="divide-y divide-outline-variant">
          {build.items.map((entry, index) => (
            <li key={entry.modelId} className="py-3">
              Item {index + 1} · Qtd. {entry.quantity} ·{" "}
              {entry.mode === "reuse" ? "Já possuo" : "Comprar"}
            </li>
          ))}
        </ul>
      ) : (
        <WorkbenchTable
          prices={available}
          report={summary.report}
          onPreview={(id, trigger) => setPreview({ id, trigger })}
          onCheck={(id) => setPanel({ id })}
        />
      )}
      <Costs {...summary} />
      {panel && (
        <CheckPanel
          id={panel.id}
          report={summary.report}
          names={names}
          onClose={() => setPanel(undefined)}
        />
      )}
      {preview && (
        <QuickView
          modelId={preview.id}
          onClose={() => {
            setPreview(undefined);
            preview.trigger.focus({ preventScroll: true });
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

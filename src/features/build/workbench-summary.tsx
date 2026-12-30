"use client";
import { Zap } from "lucide-react";
import { FragmentFocus } from "@/components/fragment-focus";
import { formatBrlFromCents } from "@/lib/format-currency";
import { states } from "./workbench-diagnosis";
import type { Diagnosis } from "./workbench-diagnosis";
import type { Prices } from "./workbench-table";
type SummaryProps = {
  full: boolean;
  prices?: Prices;
  report?: Diagnosis;
  budget?: number;
  onCheck: () => void;
};
export const secondary =
  "inline-flex min-h-11 items-center justify-center rounded-control border border-outline bg-surface-container-low px-4 text-label-md hover:border-primary";
export function hasWorkbenchTotal(prices?: Prices, report?: Diagnosis | null) {
  if (prices?.combined.status !== "total") return false;
  return prices.pc.status === "empty" || report?.composition.complete === true;
}
export function Summary({
  prices,
  report,
  budget,
  onCheck,
  full,
}: SummaryProps) {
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
export function Costs({ prices, report, budget, onCheck, full }: SummaryProps) {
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
function Amounts({ prices, full }: Pick<SummaryProps, "prices" | "full">) {
  const owned = prices?.items.filter((item) => item.mode === "reuse").length;
  return (
    <>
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
      {prices && <p>Valores no PIX, sem frete.</p>}
      {!!owned && (
        <p>
          Já possuo · {owned}{" "}
          {owned === 1 ? "modelo excluído" : "modelos excluídos"} do custo de
          compra.
        </p>
      )}
    </>
  );
}
function MobileCosts({ prices, report, budget, full, onCheck }: SummaryProps) {
  const pending = prices?.combined.pending;
  return (
    <details
      data-bench-cost
      className="fixed inset-x-0 bottom-0 z-30 max-h-dvh overflow-auto border-t border-outline-variant bg-surface-container px-4 md:hidden"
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

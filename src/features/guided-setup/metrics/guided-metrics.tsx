"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { gameLabels, priorityLabels } from "@/features/catalog/profile-labels";
import { gameSchema, prioritySchema } from "@/features/catalog/schemas";
import {
  guidedExitDiagnosticSchema,
  guidedMetricsPeriodSchema,
  profileKey,
} from "./metrics";
import { useReport } from "./use-report";
import type {
  GuidedMetricsPeriod,
  GuidedMetricsSummary,
  ProfileKey,
} from "./metrics";
const profileOptions = gameSchema.options.flatMap((game) =>
  prioritySchema.options.map((priority) => ({
    key: profileKey({ game, priority }),
    game,
    priority,
  })),
);
const periods = {
  today: "Hoje",
  week: "Últimos 7 dias",
  month: "Últimos 30 dias",
  all: "Todo o período disponível",
};
const reasons = {
  price: "Preço alterado",
  store: "Loja alterada",
  seller: "Vendedor alterado",
  delivery: "Responsável pela entrega alterado",
  affiliate: "Vínculo alterado",
  destination: "Destino alterado",
  expired: "Oferta vencida",
  "out-of-stock": "Sem estoque",
  "seller-suspended": "Vendedor suspenso",
  offer: "Oferta substituída",
  "tower-replaced": "Configuração retirada",
  "over-budget": "Acima do teto",
  unavailable: "Indisponibilidade",
  popup: "Abertura bloqueada",
  reconfirmation: "Falha de reconferência",
};
const percent = new Intl.NumberFormat("pt-BR", {
  style: "percent",
  maximumFractionDigits: 1,
});
type GuidedMetricsProps = { scope: string };
export function GuidedMetrics({ scope }: GuidedMetricsProps) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="min-w-0 rounded-md border border-outline-variant bg-surface p-gutter-md lg:col-span-12"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer scroll-mt-28 py-2 text-title-md">
        Métricas da demonstração
      </summary>
      {open && <Report key={scope} scope={scope} />}
    </details>
  );
}
function Summary({
  data,
  profile,
}: {
  data: GuidedMetricsSummary;
  profile: ProfileKey | "all";
}) {
  const counts =
    data.profiles.find((p) => profileKey(p) === profile) ?? data.total;
  const entries = {
    Tentativas: counts.attempts,
    "Saídas únicas": counts.exits,
    "Taxa de saída": rate(counts.exitRate),
    "Cobertura comercial": rate(counts.coverageRate),
    "Taxa de falha técnica": rate(counts.technicalFailureRate),
    Recomendações: counts.recommendations,
    "Orçamento insuficiente": counts.overBudget,
    Indisponibilidade: counts.unavailable,
    "Em processamento": counts.processing,
    "Consultas interrompidas": counts.interrupted,
    "Erros recuperáveis": counts.recoverableErrors,
    "Falhas definitivas": counts.technicalFailures,
  };
  const interruptions = guidedExitDiagnosticSchema.options.filter(
    (reason) => counts.exitDiagnostics[reason] > 0,
  );
  return (
    <section aria-label="Resumo da sessão" className="grid gap-gutter-md">
      <dl className="grid gap-gutter-sm sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(entries).map(([name, value]) => (
          <div
            key={name}
            className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface-container-low p-gutter-sm"
          >
            <dt>{name}</dt>
            <dd className="font-mono text-title-md tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <h3 className="text-title-md">Interrupções de saída</h3>
      {interruptions.length > 0 ? (
        <dl>
          {interruptions.map((reason) => (
            <div key={reason} className="flex gap-gutter-sm">
              <dt>{reasons[reason]}</dt>
              <dd className="ml-auto text-right font-mono tabular-nums">
                {counts.exitDiagnostics[reason]}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>Nenhuma interrupção de saída no período.</p>
      )}
    </section>
  );
}
function Report({ scope }: { scope: string }) {
  const [period, setPeriod] = useState<GuidedMetricsPeriod>("today");
  const [profile, setProfile] = useState<ProfileKey | "all">("all");
  const { data, setVersion, setData } = useReport(scope, period);
  const style =
    "min-h-11 w-full min-w-0 rounded-control border border-outline-control bg-surface px-3 py-2 text-body-lg text-on-surface enabled:hover:border-on-surface md:text-body-md";
  return (
    <div className="mt-gutter-md grid gap-gutter-md text-body-sm">
      <p className="max-w-prose text-on-surface-variant">
        Dados simulados desta sessão, no horário de Brasília. Cada recomendação
        com uma ou mais saídas conta uma vez. Uma saída indica intenção de
        compra e não comprova venda.
      </p>
      <div className="grid items-end gap-gutter-sm sm:grid-cols-2 lg:grid-cols-3">
        <label className="grid min-w-0 gap-1">
          Período
          <select
            className={style}
            value={period}
            onChange={(event) => {
              const parsed = guidedMetricsPeriodSchema.safeParse(
                event.currentTarget.value,
              );
              if (!parsed.success) return;
              setData({ status: "loading" });
              setPeriod(parsed.data);
            }}
          >
            {guidedMetricsPeriodSchema.options.map((key) => (
              <option key={key} value={key}>
                {periods[key]}
              </option>
            ))}
          </select>
        </label>
        <label className="grid min-w-0 gap-1">
          Perfil
          <select
            className={style}
            value={profile}
            onChange={(event) =>
              setProfile(
                profileOptions.find(
                  (option) => option.key === event.currentTarget.value,
                )?.key ?? "all",
              )
            }
          >
            <option value="all">Todos os perfis</option>
            {profileOptions.map(({ key, game, priority }) => (
              <option key={key} value={key}>
                {gameLabels[game]} · {priorityLabels[priority]}
              </option>
            ))}
          </select>
        </label>
        <Button
          tone="neutral"
          onClick={() => {
            setData({ status: "loading" });
            setVersion((v) => v + 1);
          }}
        >
          Atualizar métricas
        </Button>
      </div>
      {data.status === "loading" && <p role="status">Carregando métricas…</p>}
      {data.status === "error" && (
        <p role="alert">Resumo indisponível. Tente atualizar as métricas.</p>
      )}
      {data.status === "ready" && (
        <Summary data={data.summary} profile={profile} />
      )}
    </div>
  );
}
function rate(value: number | null) {
  return value === null ? "Sem dados" : percent.format(value);
}

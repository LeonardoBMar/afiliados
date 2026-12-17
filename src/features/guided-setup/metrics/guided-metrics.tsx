"use client";
import { useState, useEffect } from "react";
import { gameLabels, priorityLabels } from "@/features/catalog/profile-labels";
import { gameSchema, prioritySchema } from "../../catalog/schemas";
import { Button } from "@/components/ui/button";
import {
  profileKey,
  type ProfileKey,
  guidedMetricsPeriodSchema,
  guidedExitDiagnosticSchema,
  type GuidedMetricsSummary,
  type GuidedMetricsPeriod,
} from "./metrics";
import { readMetrics } from "./metrics-client";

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
function rate(value: number | null) {
  return value === null ? "Sem dados" : percent.format(value);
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
      {interruptions.length ? (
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
            onChange={(e) => {
              setData(null);
              setPeriod(guidedMetricsPeriodSchema.parse(e.target.value));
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
            onChange={(e) =>
              setProfile(
                profileOptions.find((option) => option.key === e.target.value)
                  ?.key ?? "all",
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
            setData(null);
            setVersion((v) => v + 1);
          }}
        >
          Atualizar métricas
        </Button>
      </div>
      {!data ? (
        <p role="status">Carregando métricas…</p>
      ) : data === "error" ? (
        <p role="alert">Resumo indisponível. Tente atualizar as métricas.</p>
      ) : (
        <Summary data={data} profile={profile} />
      )}
    </div>
  );
}

export function GuidedMetrics({ scope }: { scope: string }) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="min-w-0 rounded-md border border-outline-variant bg-surface p-gutter-md lg:col-span-12"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="cursor-pointer scroll-mt-28 py-2 text-title-md">
        Métricas da demonstração
      </summary>
      {open && <Report key={scope} scope={scope} />}
    </details>
  );
}

function useReport(scope: string, period: GuidedMetricsPeriod) {
  const [version, setVersion] = useState(0);
  const [data, setData] = useState<GuidedMetricsSummary | null | "error">(null);
  useEffect(() => {
    const refresh = () => setVersion((n) => n + 1);
    window.addEventListener("guided-metrics-updated", refresh);
    const controller = new AbortController();
    void readMetrics(
      scope,
      period,
      AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
    )
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setData("error");
      });
    return () => {
      controller.abort();
      window.removeEventListener("guided-metrics-updated", refresh);
    };
  }, [scope, period, version]);
  return { data, setVersion, setData };
}

"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { categoryLabels } from "@/features/catalog/category-labels";
import {
  gameLabels,
  guidedPriorities,
} from "@/features/catalog/profile-labels";
import { modelSchema } from "@/features/catalog/schemas";
import { workloadLabels } from "../profile-labels";
import {
  guidedExitDiagnosticSchema,
  guidedMetricsPeriodSchema,
  profileKey,
} from "./metrics";
import { metricProfiles } from "./metrics-schemas";
import { useReport } from "./use-report";
import type { GuidedMetricsSummary, ProfileKey } from "./metrics";
import type { GuidedAnswers } from "@/features/recommendations/url-answers";
const profileOptions = metricProfiles.map((profile) => ({
  key: profileKey(profile),
  purpose: "workload" in profile ? "study-work" : "gaming",
  label:
    "workload" in profile
      ? workloadLabels[profile.workload]
      : `${gameLabels[profile.game]} · ${guidedPriorities[profile.priority]}`,
}));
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
type GuidedMetricsProps = { scope: string; purpose: GuidedAnswers["purpose"] };
type SummaryProps = {
  gaming: boolean;
  data: GuidedMetricsSummary;
  profile: ProfileKey | "all";
};
export function GuidedMetrics({ scope, purpose }: GuidedMetricsProps) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="min-w-0 rounded-md border border-outline-variant bg-surface p-gutter-md lg:col-span-12"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer scroll-mt-28 py-2 text-title-md">
        Métricas da demonstração
      </summary>
      {open && <Report key={scope} scope={scope} purpose={purpose} />}
    </details>
  );
}
function Summary({ data, profile, gaming }: SummaryProps) {
  const counts =
    data.profiles.find((p) => profileKey(p) === profile) ?? data.total;
  const entries = {
    Tentativas: counts.attempts,
    "Preferência por comparar": counts.comparePreferences,
    "Comparações apresentadas": counts.comparisons,
    ...modalityEntries("Montado", counts.desktop),
    ...modalityEntries("Peças", counts.parts),
    ...(gaming &&
      "fpsCoverage" in counts && {
        "Cobertura de FPS": rate(counts.fpsCoverage),
      }),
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
    "Aberturas da Bancada": counts.workbench,
    Personalizações: counts.customizations,
    Cancelamentos: counts.cancellations,
    "Custo maior": counts.costIncreases,
    "Custo menor": counts.costDecreases,
    ...Object.fromEntries(
      modelSchema.shape.role.options
        .filter((role) => counts.roles[role])
        .map((role) => [
          `Troca ou adição · ${categoryLabels[role]}`,
          counts.roles[role],
        ]),
    ),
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
function Report({ scope, purpose }: GuidedMetricsProps) {
  const [selected, setSelected] = useState<ProfileKey | "all">("all");
  const options = profileOptions.filter((option) => option.purpose === purpose);
  const profile =
    options.find((option) => option.key === selected)?.key ?? "all";
  const { data, period, changePeriod, refresh } = useReport(scope);
  const style =
    "min-h-11 w-full min-w-0 rounded-control border border-outline-control bg-surface px-3 py-2 text-body-lg text-on-surface enabled:hover:border-on-surface md:text-body-md";
  return (
    <div className="mt-gutter-md grid gap-gutter-md text-body-sm">
      <p className="max-w-prose text-on-surface-variant">
        Dados simulados desta sessão, no horário de Brasília. Cada recomendação
        com uma ou mais saídas conta uma vez. Uma saída indica intenção de
        compra e não comprova venda. Cada ação de personalização conta uma vez
        por tentativa e categoria. O custo compara a peça escolhida com a
        recomendada. Contamos abandono quando a consulta é interrompida para a
        opção pedida ou a tentativa vence sem saída nem abertura da Bancada para
        uma recomendação visitada.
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
              if (parsed.success) changePeriod(parsed.data);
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
            disabled={!purpose}
            onChange={(event) =>
              setSelected(
                options.find(
                  (option) => option.key === event.currentTarget.value,
                )?.key ?? "all",
              )
            }
          >
            <option value="all">Todos os perfis</option>
            {options.map(({ key, label }) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <Button tone="neutral" onClick={refresh}>
          Atualizar métricas
        </Button>
      </div>
      {data.status === "loading" && <p role="status">Carregando métricas…</p>}
      {data.status === "error" && (
        <p role="alert">Resumo indisponível. Tente atualizar as métricas.</p>
      )}
      {data.status === "ready" && (
        <Summary
          data={data.summary}
          profile={profile}
          gaming={purpose === "gaming"}
        />
      )}
    </div>
  );
}
function modalityEntries(
  label: string,
  counts: GuidedMetricsSummary["total"]["desktop"],
) {
  return {
    [`${label} · preferência inicial`]: counts.preferences,
    [`${label} · recomendações`]: counts.recommendations,
    [`${label} · acima do teto`]: counts.overBudget,
    [`${label} · indisponíveis`]: counts.unavailable,
    [`${label} · erros`]: counts.errors,
    [`${label} · alternâncias para esta opção`]: counts.switches,
    [`${label} · saídas`]: counts.exits,
    [`${label} · aberturas da Bancada`]: counts.workbench,
    [`${label} · cancelamentos`]: counts.cancellations,
    [`${label} · abandonos`]: counts.abandoned,
  };
}
function rate(value: number | null) {
  return value === null ? "Sem dados" : percent.format(value);
}

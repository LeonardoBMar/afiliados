"use client";
import { CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatBrlFromCents } from "@/lib/format-currency";
import type { GuidedConsultationResult } from "../schemas";
import type { ReactElement } from "react";
type SummaryProps = {
  props: {
    result: GuidedConsultationResult;
    budgetCents: number;
    onEditBudget: (suggestedCents?: number) => void;
    onRecover: () => void;
  };
  missingId: string;
  reconsult: ReactElement;
};
const errorMessages = {
  timeout: "A consulta demorou mais do que o esperado.",
  offline: "Verifique sua conexão com a internet.",
  "service-unavailable": "O serviço está temporariamente indisponível.",
  "invalid-response": "Não conseguimos confirmar esta configuração.",
  rejected: "A consulta não pôde ser aceita.",
};
const unavailableMessages = {
  "empty-catalog": "Estamos preparando as configurações.",
  "no-profile-evidence":
    "Ainda não há configuração publicada para este perfil.",
  "no-complete-offers":
    "Cada torre revisada para este perfil tem pelo menos uma peça sem oferta válida.",
};
export function ResultSummary(input: SummaryProps) {
  const { result } = input.props;
  switch (result.status) {
    case "error":
      return <ErrorSummary {...input} result={result} />;
    case "recommended":
      return <RecommendedSummary {...input} result={result} />;
    case "unavailable":
      return <UnavailableSummary {...input} result={result} />;
    case "over-budget":
      return <OverBudgetSummary {...input} result={result} />;
  }
}
function ErrorSummary({
  result,
  props,
}: SummaryProps & {
  result: Extract<GuidedConsultationResult, { status: "error" }>;
}) {
  return (
    <>
      <p role="alert" className="text-error-text">
        {errorMessages[result.reason]}
      </p>
      <div className="mt-gutter-sm">
        <Button onClick={props.onRecover}>
          {result.reason === "invalid-response" || result.reason === "rejected"
            ? "Atualizar consulta"
            : "Tentar novamente"}
        </Button>
      </div>
    </>
  );
}
function RecommendedSummary({
  result,
}: SummaryProps & {
  result: Extract<GuidedConsultationResult, { status: "recommended" }>;
}) {
  return (
    <>
      <p className="text-title-lg">{result.configuration.name}</p>
      <div className="flex flex-wrap items-center gap-x-gutter-sm gap-y-gutter-xs text-label-md">
        <span className="inline-flex items-center gap-2">
          <CircleCheck size={18} className="text-success" aria-hidden="true" />
          Configuração revisada
        </span>
        <span className="text-on-surface-variant">
          Revisão {result.configuration.revision}
        </span>
      </div>
      <p className="text-body-sm text-on-surface-variant">
        A equipe avaliou essas peças em conjunto para o perfil confirmado.
      </p>
    </>
  );
}
function UnavailableSummary({
  result,
  reconsult,
}: SummaryProps & {
  result: Extract<GuidedConsultationResult, { status: "unavailable" }>;
}) {
  return (
    <>
      <p className="text-on-surface-variant">
        {result.reason
          ? unavailableMessages[result.reason]
          : "Nenhuma torre completa está disponível para o perfil confirmado."}
      </p>
      <div className="mt-gutter-sm">{reconsult}</div>
    </>
  );
}
function OverBudgetSummary({
  result,
  props: { budgetCents, onEditBudget },
  missingId,
  reconsult,
}: SummaryProps & {
  result: Extract<GuidedConsultationResult, { status: "over-budget" }>;
}) {
  const { minimumCents } = result;
  return (
    <>
      <dl className="grid gap-gutter-sm">
        {budgetRow("Teto informado", budgetCents)}
        {budgetRow("Menor total completo das peças no PIX", minimumCents)}
      </dl>
      <p
        id={missingId}
        className="font-mono text-title-md wrap-anywhere tabular-nums"
      >
        Falta {formatBrlFromCents(result.missingCents)}
      </p>
      <p className="text-body-sm text-on-surface-variant">
        O orçamento não inclui frete, montagem, sistema operacional ou
        periféricos.
      </p>
      <div className="mt-gutter-sm flex flex-wrap gap-gutter-sm">
        <Button tone="neutral" onClick={() => onEditBudget()}>
          Alterar orçamento
        </Button>
        <Button tone="neutral" onClick={() => onEditBudget(minimumCents)}>
          Usar {formatBrlFromCents(minimumCents)} como teto
        </Button>
        {reconsult}
      </div>
    </>
  );
}
function budgetRow(label: string, cents: number) {
  return (
    <div className="flex flex-wrap justify-between gap-x-gutter-sm">
      <dt className="text-on-surface-variant">{label}</dt>
      <dd className="font-mono wrap-anywhere tabular-nums">
        {formatBrlFromCents(cents)}
      </dd>
    </div>
  );
}

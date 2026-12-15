import { CircleCheck } from "lucide-react";
import { useState, useEffect, useId } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { formatBrlFromCents } from "@/lib/format-currency";
import { GuidedEvidence } from "./guided-evidence";
import type { GuidedSavedSelection } from "./guided-session";
import { restoreOffers, type RestoredOffers } from "./restore-offers";
import { recheck } from "./offer-recheck";
import { type ExitContext } from "./use-guided-exit";
import { GuidedOffers } from "./guided-offers";
import { GuidedParts } from "./guided-parts";
import type { GuidedConsultationResult } from "./schemas";

const titles = {
  recommended: "Configuração recomendada",
  "over-budget": "Orçamento insuficiente",
  unavailable: "Configuração indisponível",
  error: "Não conseguimos consultar as configurações",
} satisfies Record<GuidedConsultationResult["status"], string>;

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

function focusHeading(heading: HTMLHeadingElement | null) {
  if (!heading) return;
  heading.focus({ preventScroll: true });
  const panel = heading.closest("section");
  (panel ?? heading).scrollIntoView?.({ block: "start" });
  if (heading.getBoundingClientRect().bottom > window.innerHeight) {
    heading.scrollIntoView?.({ block: "nearest" });
  }
}

export function GuidedResult({
  result,
  profile,
  budgetCents,
  shouldFocus,
  offersDisabled,
  exitContext,
  restoring,
  restoredSelection,
  onSaveSelection,
  exitStopped,
  onEdit,
  onEditBudget,
  onReconsult,
  onRecover,
}: {
  result: GuidedConsultationResult;
  profile: string;
  budgetCents: number;
  shouldFocus: boolean;
  offersDisabled: boolean;
  exitContext?: ExitContext;
  restoring?: boolean;
  restoredSelection?: GuidedSavedSelection;
  onSaveSelection?: (snapshot: GuidedSavedSelection) => void;
  exitStopped?: boolean;
  onEdit: () => void;
  onReconsult: () => void;
  onRecover: () => void;
  onEditBudget: (suggestedCents?: number) => void;
}) {
  const titleId = useId();
  const missingId = useId();
  const stoppedId = useId();
  // A montagem corresponde a um único envio, inclusive ao voltar pelo histórico.
  const [recovery] = useState(() =>
    restoring && exitContext && result.status === "recommended"
      ? {
          context: exitContext,
          configuration: result.configuration,
          saved: restoredSelection,
        }
      : null,
  );
  const [restored, setRestored] = useState<RestoredOffers | null | "failed">();
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!recovery) return;
    const controller = new AbortController();
    const { context, configuration, saved } = recovery;
    queueMicrotask(() => {
      if (controller.signal.aborted) return;
      void restoreOffers(
        context,
        configuration,
        saved,
        recheck,
        AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
      )
        .then(({ result: updated, selection, outcome }) => {
          if (controller.signal.aborted) return;
          setRestored(selection ?? null);
          context.apply(context.submission.attemptId, updated, outcome);
        })
        .catch(() => {
          if (!controller.signal.aborted) setRestored("failed");
        });
    });
    return () => controller.abort();
  }, [recovery, retry]);
  if (recovery && (restored === undefined || restored === "failed")) {
    return (
      <Card
        className="grid gap-gutter-sm"
        data-guided-restoring={restored === undefined ? true : undefined}
      >
        {restored === "failed" ? (
          <>
            <h2
              data-guided-change
              aria-describedby={missingId}
              tabIndex={-1}
              ref={focusHeading}
              className="scroll-mt-28 text-title-lg"
            >
              Não conseguimos recuperar as ofertas
            </h2>
            <p id={missingId}>
              Confira novamente ou inicie outra consulta com suas respostas.
            </p>
            <Button
              disabled={offersDisabled}
              onClick={() => {
                setRestored(undefined);
                setRetry((n) => n + 1);
              }}
            >
              Conferir novamente
            </Button>
            <Button
              disabled={offersDisabled}
              tone="neutral"
              onClick={onReconsult}
            >
              Consultar novamente
            </Button>
          </>
        ) : (
          <p role="status">Conferindo as ofertas da consulta anterior…</p>
        )}
      </Card>
    );
  }

  return (
    <section
      aria-labelledby={titleId}
      className="min-w-0 scroll-mt-28 motion-safe:transition-opacity motion-safe:duration-surface-enter motion-safe:ease-ui lg:col-span-7 motion-safe:starting:opacity-0 [@media(max-height:300px)]:scroll-mt-21"
    >
      <Card className="max-sm:p-gutter-md">
        <CardBody className="grid gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-x-gutter-sm">
            <p className="text-label-md text-on-surface-variant">{profile}</p>
            <Button tone="neutral" onClick={onEdit}>
              Editar respostas
            </Button>
          </div>
          <h2
            data-guided-focus="resultado"
            data-guided-change={
              recovery && result.status !== "recommended" ? true : undefined
            }
            key={result.status}
            ref={shouldFocus ? focusHeading : undefined}
            id={titleId}
            aria-describedby={
              [
                exitStopped && stoppedId,
                result.status === "over-budget" && missingId,
              ]
                .filter(Boolean)
                .join(" ") || undefined
            }
            tabIndex={-1}
            className="scroll-mb-2 rounded-control text-headline-md"
          >
            {titles[result.status]}
          </h2>
          {exitStopped && (
            <p id={stoppedId} className="text-body-sm">
              {recovery ? "As condições mudaram." : "Saída interrompida."} A
              configuração anterior deixou de estar disponível nas condições
              confirmadas. Revise suas respostas ou consulte novamente.
            </p>
          )}
          {result.status === "error" && (
            <>
              <p role="alert" className="text-error-text">
                {errorMessages[result.reason]}
              </p>
              <div className="mt-gutter-sm">
                <Button onClick={onRecover}>
                  {result.reason === "invalid-response" ||
                  result.reason === "rejected"
                    ? "Atualizar consulta"
                    : "Tentar novamente"}
                </Button>
              </div>
            </>
          )}
          {result.status === "recommended" && (
            <>
              <p className="text-title-lg">{result.configuration.name}</p>
              <div className="flex flex-wrap items-center gap-x-gutter-sm gap-y-gutter-xs text-label-md">
                <span className="inline-flex items-center gap-2">
                  <CircleCheck
                    size={18}
                    className="text-success"
                    aria-hidden="true"
                  />
                  Configuração revisada
                </span>
                <span className="text-on-surface-variant">
                  Revisão {result.configuration.revision}
                </span>
              </div>
              <p className="text-body-sm text-on-surface-variant">
                A equipe avaliou essas peças em conjunto para o perfil
                confirmado.
              </p>
            </>
          )}
          {result.status === "over-budget" && (
            <>
              <dl className="grid gap-gutter-sm">
                <div className="flex flex-wrap justify-between gap-x-gutter-sm">
                  <dt className="text-on-surface-variant">Teto informado</dt>
                  <dd className="font-mono wrap-anywhere tabular-nums">
                    {formatBrlFromCents(budgetCents)}
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-x-gutter-sm">
                  <dt className="text-on-surface-variant">
                    Menor total completo das peças no PIX
                  </dt>
                  <dd className="font-mono wrap-anywhere tabular-nums">
                    {formatBrlFromCents(result.minimumCents)}
                  </dd>
                </div>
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
                <Button
                  tone="neutral"
                  onClick={() => onEditBudget(result.minimumCents)}
                >
                  Usar {formatBrlFromCents(result.minimumCents)} como teto
                </Button>
                <Button
                  tone="neutral"
                  disabled={offersDisabled}
                  onClick={onReconsult}
                >
                  Consultar novamente
                </Button>
              </div>
            </>
          )}
          {result.status === "unavailable" && (
            <>
              <p className="text-on-surface-variant">
                {result.reason
                  ? unavailableMessages[result.reason]
                  : "Nenhuma torre completa está disponível para o perfil confirmado."}
              </p>
              <div className="mt-gutter-sm">
                <Button
                  tone="neutral"
                  disabled={offersDisabled}
                  onClick={onReconsult}
                >
                  Consultar novamente
                </Button>
              </div>
            </>
          )}
        </CardBody>
        {result.status === "recommended" && (
          <>
            <GuidedEvidence
              configuration={result.configuration}
              budgetCents={budgetCents}
              profile={profile}
            />
            <GuidedParts
              configuration={result.configuration}
              budgetCents={budgetCents}
            />
            <GuidedOffers
              configuration={result.configuration}
              budgetCents={budgetCents}
              disabled={offersDisabled}
              restored={
                restored && restored !== "failed" ? restored : undefined
              }
              onSaveSelection={onSaveSelection}
              exitContext={exitContext}
            />
          </>
        )}
      </Card>
    </section>
  );
}

import { ResultSummary } from "./result-summary";
import { useState, useEffect, useId } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { focusAndScroll } from "@/lib/focus";
import { GuidedEvidence } from "./guided-evidence";
import type { GuidedSavedSelection } from "../session/guided-session";
import { restoreOffers, type RestoredOffers } from "../offers/restore-offers";
import { recheck } from "../offers/offer-recheck";
import { type ExitContext } from "../offers/use-guided-exit";
import { GuidedOffers } from "../offers/guided-offers";
import { GuidedParts } from "./guided-parts";
import type { GuidedConsultationResult } from "../schemas";

const titles = {
  recommended: "Configuração recomendada",
  "over-budget": "Orçamento insuficiente",
  unavailable: "Configuração indisponível",
  error: "Não conseguimos consultar as configurações",
} satisfies Record<GuidedConsultationResult["status"], string>;

function focusHeading(heading: HTMLHeadingElement | null) {
  focusAndScroll(heading, "start", heading?.closest("section") ?? heading);
}

type GuidedResultProps = {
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
};

function useOfferRecovery({
  result,
  restoring,
  exitContext: exit,
  restoredSelection: saved,
}: GuidedResultProps) {
  // A montagem corresponde a um único envio, inclusive ao voltar pelo histórico.
  const [recovery] = useState(() =>
    restoring && exit && result.status === "recommended"
      ? { exit, config: result.configuration, saved }
      : null,
  );
  const [restored, setRestored] = useState<
    RestoredOffers | "pending" | "failed" | undefined
  >(recovery ? "pending" : undefined);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!recovery) return;
    const controller = new AbortController();
    const { exit, config, saved } = recovery;
    queueMicrotask(async () => {
      if (controller.signal.aborted) return;
      try {
        const timeout = AbortSignal.timeout(10_000);
        const signal = AbortSignal.any([controller.signal, timeout]);
        const next = await restoreOffers(exit, config, saved, {
          read: recheck,
          signal,
        });
        if (controller.signal.aborted) return;
        setRestored(next.selection);
        exit.apply(exit.submission.attemptId, next.result, next.outcome);
      } catch {
        if (!controller.signal.aborted) setRestored("failed");
      }
    });
    return () => controller.abort();
  }, [recovery, attempt]);
  function retry() {
    setRestored("pending");
    setAttempt((n) => n + 1);
  }
  return { recovery: Boolean(recovery), restored, retry };
}

export function GuidedResult(props: GuidedResultProps) {
  const { result, budgetCents, offersDisabled, profile, onReconsult } = props;
  const { recovery, restored, retry } = useOfferRecovery(props);
  const titleId = useId();
  const missingId = useId();
  const stoppedId = useId();
  const reconsult = (
    <Button disabled={offersDisabled} tone="neutral" onClick={onReconsult}>
      Consultar novamente
    </Button>
  );
  if (typeof restored === "string")
    return (
      <OfferRecoveryView
        {...{ restored, offersDisabled, missingId, retry, reconsult }}
      />
    );

  return (
    <section
      aria-labelledby={titleId}
      className="min-w-0 scroll-mt-28 motion-safe:transition-opacity motion-safe:duration-surface-enter motion-safe:ease-ui lg:col-span-7 motion-safe:starting:opacity-0 [@media(max-height:300px)]:scroll-mt-21"
    >
      <Card className="max-sm:p-gutter-md">
        <CardBody className="grid gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-x-gutter-sm">
            <p className="text-label-md text-on-surface-variant">{profile}</p>
            <Button tone="neutral" onClick={props.onEdit}>
              Editar respostas
            </Button>
          </div>
          <ResultHeading
            {...{ result, props, recovery, titleId, missingId, stoppedId }}
          />
          <ResultSummary {...{ props, missingId, reconsult }} />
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
              restored={restored}
              onSaveSelection={props.onSaveSelection}
              exitContext={props.exitContext}
            />
          </>
        )}
      </Card>
    </section>
  );
}

function ResultHeading({
  result,
  props,
  recovery,
  titleId,
  missingId,
  stoppedId,
}: {
  props: GuidedResultProps;
  result: GuidedConsultationResult;
  recovery: ReturnType<typeof useOfferRecovery>["recovery"];
  titleId: string;
  missingId: string;
  stoppedId: string;
}) {
  const { status } = result;
  const changed = recovery && status !== "recommended";
  const descriptions = [
    props.exitStopped && stoppedId,
    status === "over-budget" && missingId,
  ];
  return (
    <>
      <h2
        data-guided-focus="resultado"
        data-guided-change={changed || undefined}
        key={status}
        ref={props.shouldFocus ? focusHeading : undefined}
        id={titleId}
        aria-describedby={descriptions.filter(Boolean).join(" ") || undefined}
        tabIndex={-1}
        className="scroll-mb-2 rounded-control text-headline-md"
      >
        {titles[status]}
      </h2>
      {props.exitStopped && (
        <p id={stoppedId} className="text-body-sm">
          {recovery ? "As condições mudaram." : "Saída interrompida."} A
          configuração anterior deixou de estar disponível nas condições
          confirmadas. Revise suas respostas ou consulte novamente.
        </p>
      )}
    </>
  );
}

function OfferRecoveryView({
  restored,
  offersDisabled,
  missingId,
  retry,
  reconsult,
}: {
  restored: "pending" | "failed";
  offersDisabled: boolean;
  missingId: string;
  retry: () => void;
  reconsult: React.ReactElement;
}) {
  return (
    <Card
      className="grid gap-gutter-sm"
      data-guided-restoring={restored === "pending" ? true : undefined}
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
          <Button disabled={offersDisabled} onClick={retry}>
            Conferir novamente
          </Button>
          {reconsult}
        </>
      ) : (
        <p role="status">Conferindo as ofertas da consulta anterior…</p>
      )}
    </Card>
  );
}

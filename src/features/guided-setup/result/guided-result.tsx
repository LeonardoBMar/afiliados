"use client";
import { Activity, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { presentedResult } from "../consultation/consultation-response";
import { GuidedOffers } from "../offers/guided-offers";
import { GuidedEvidence } from "./guided-evidence";
import { ChoiceNotice, DesktopResult, focusHeading } from "./modality-result";
import { PurchaseComparison } from "./purchase-comparison";
import { ResultSummary } from "./result-summary";
import { useOfferRecovery } from "./use-offer-recovery";
import type { ExitContext } from "../offers/use-guided-exit";
import type { GuidedConsultationResult } from "../schemas";
import type { GuidedSavedSelection } from "../session/guided-session";
import type { ModalityPanelProps } from "./modality-result";
import type { ReactElement } from "react";
const titles = {
  recommended: "Configuração recomendada",
  "over-budget": "Orçamento insuficiente",
  unavailable: "Configuração indisponível",
  error: "Não conseguimos consultar as configurações",
} satisfies Record<GuidedConsultationResult["status"], string>;
type GuidedResultProps = ModalityPanelProps & {
  budgetCents: number;
  exitContext?: ExitContext;
  restoring?: boolean;
  restoredSelection?: GuidedSavedSelection;
  onSaveSelection?: (snapshot: GuidedSavedSelection) => void;
  exitStopped?: boolean;
};
type ResultHeadingProps = {
  props: GuidedResultProps;
  result: GuidedConsultationResult;
  recovery: ReturnType<typeof useOfferRecovery>["recovery"];
  titleId: string;
  missingId: string;
  stoppedId: string;
};
type OfferRecoveryViewProps = {
  restored: "pending" | "failed";
  offersDisabled: boolean;
  missingId: string;
  onRetry: () => void;
  reconsult: ReactElement;
};
export function GuidedResult(props: GuidedResultProps) {
  const { choice } = props.result;
  const [notice, setNotice] = useState<string>();
  const desktop =
    presentedResult(props.result, props.displayed) !== props.result;
  return (
    <>
      {desktop && choice && (
        <DesktopResult
          {...props}
          choice={choice}
          notice={notice}
          onStop={setNotice}
        />
      )}
      <Activity mode={desktop ? "hidden" : "visible"}>
        <PartsResult {...props} />
      </Activity>
      {!notice && <ResultComparison {...props} />}
    </>
  );
}
function ResultComparison(props: GuidedResultProps) {
  const { choice } = props.result;
  const comparison = !props.offersDisabled &&
    props.result.status === "recommended" &&
    choice &&
    choice.comparison &&
    choice.desktop.status === "recommended" &&
    choice.preference === "compare" && (
      <PurchaseComparison
        configuration={props.result.configuration}
        desktop={choice.desktop.desktop}
        comparison={choice.comparison}
        selection={props.restoredSelection}
      />
    );
  return comparison;
}
function PartsResult(props: GuidedResultProps) {
  const { result, budgetCents, offersDisabled, profile, onReconsult } = props;
  const { recovery, state, retry } = useOfferRecovery(props);
  const titleId = useId();
  const missingId = useId();
  const stoppedId = useId();
  const reconsult = (
    <Button disabled={offersDisabled} tone="neutral" onClick={onReconsult}>
      Consultar novamente
    </Button>
  );
  if (state.status !== "ready")
    return (
      <OfferRecoveryView
        restored={state.status}
        offersDisabled={offersDisabled}
        missingId={missingId}
        onRetry={retry}
        reconsult={reconsult}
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
            result={result}
            props={props}
            recovery={recovery}
            titleId={titleId}
            missingId={missingId}
            stoppedId={stoppedId}
          />
          {result.choice && (
            <ChoiceNotice
              offersDisabled={offersDisabled}
              onDisplay={props.onDisplay}
              choice={result.choice}
            />
          )}
          <ResultSummary
            props={props}
            missingId={missingId}
            reconsult={reconsult}
          />
        </CardBody>
        {result.status === "recommended" && (
          <>
            <GuidedEvidence
              configuration={result.configuration}
              budgetCents={budgetCents}
              profile={profile}
            />
            <GuidedOffers
              configuration={result.configuration}
              budgetCents={budgetCents}
              disabled={offersDisabled}
              restored={state.selection}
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
}: ResultHeadingProps) {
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
  onRetry,
  reconsult,
}: OfferRecoveryViewProps) {
  return (
    <Card
      className="grid gap-gutter-sm"
      data-guided-restoring={restored === "pending" || undefined}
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
          <Button disabled={offersDisabled} onClick={onRetry}>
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

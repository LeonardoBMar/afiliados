"use client";
import { useRef } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { formatBrlFromCents } from "@/lib/format-currency";
import { useGuidedConsultation } from "../consultation/use-guided-consultation";
import { GuidedMetrics } from "../metrics/guided-metrics";
import { GuidedResult } from "../result/guided-result";
import { GuidedWaiting } from "../result/guided-waiting";
import { useGuidedPosition } from "../session/use-guided-position";
import { BudgetEditor } from "./budget-editor";
import { GuidedFormControls } from "./form-actions";
import {
  GameGroup,
  games,
  priorities,
  PriorityGroup,
} from "./guided-preferences";
import { focusControl, useGuidedActions } from "./use-guided-actions";
import { useGuidedDraft } from "./use-guided-draft";
import type { GuidedConsultationAction } from "../schemas";
import type { GuidedDemoContext } from "../session/guided-session";
import type { BudgetEditorHandle } from "./budget-editor";
import type { GuidedAnswers } from "@/features/recommendations/url-answers";
import type { ReactNode, RefObject } from "react";
type FormContext = {
  actions: ReturnType<typeof useGuidedActions>;
  consultation: ReturnType<typeof useGuidedConsultation>;
  budgetEditor: RefObject<BudgetEditorHandle | null>;
};
type GuidedFormProps = {
  initialAnswers?: GuidedAnswers;
  children?: ReactNode;
} & (
  | { consultAction: GuidedConsultationAction; demo?: never }
  | { demo: GuidedDemoContext; consultAction?: never }
);
type PreferenceFormProps = FormContext & {
  form: RefObject<HTMLFormElement | null>;
  draft: ReturnType<typeof useGuidedDraft>;
};
type GuidedResultSectionProps = FormContext & {
  onEdit: () => void;
  children: ReactNode;
};
export function GuidedForm({
  initialAnswers,
  consultAction,
  demo,
  children,
}: GuidedFormProps) {
  const draft = useGuidedDraft(initialAnswers);
  const consultation = useGuidedConsultation({
    demo,
    consultAction,
    onNavigate: draft.restore,
  });

  const { metricsScope, outcome, wait } = consultation;
  const panel = useRef<HTMLDivElement>(null);
  useGuidedPosition(panel, outcome?.restore, consultation.savePosition);
  const form = useRef<HTMLFormElement>(null);
  const budgetEditor = useRef<BudgetEditorHandle>(null);

  function focusGame() {
    const control = form.current?.querySelector<HTMLInputElement>(
      'input[name="jogo"][tabindex="0"]',
    );
    focusControl(control);
  }

  const actions = useGuidedActions(draft, consultation, focusGame);
  const updating = Boolean(wait && outcome);
  const showSkeleton = wait === "skeleton" || wait === "slow";

  return (
    <>
      <PreferenceForm
        form={form}
        actions={actions}
        consultation={consultation}
        draft={draft}
        budgetEditor={budgetEditor}
      />
      <div ref={panel} className="grid min-w-0 self-stretch lg:col-span-7">
        <div
          inert={updating}
          className={`col-start-1 row-start-1 ${updating || showSkeleton ? "invisible" : ""}`}
        >
          <GuidedResultSection
            consultation={consultation}
            actions={actions}
            budgetEditor={budgetEditor}
            onEdit={focusGame}
          >
            {children}
          </GuidedResultSection>
        </div>
        {showSkeleton && (
          <div className="col-start-1 row-start-1 self-start lg:sticky lg:top-28">
            <GuidedWaiting slow={wait === "slow"} />
          </div>
        )}
      </div>
      {metricsScope && <GuidedMetrics scope={metricsScope} />}
    </>
  );
}
function PreferenceForm({
  form,
  actions: { submit, discard, ...controls },
  consultation,
  draft,
  budgetEditor,
}: PreferenceFormProps) {
  return (
    <section aria-label="Suas preferências" className="min-w-0 lg:col-span-5">
      <form
        ref={form}
        onSubmit={submit}
        onFocus={(event) => {
          if (event.relatedTarget) consultation.preserveEditingFocus();
        }}
        onChange={consultation.preserveEditingFocus}
        className="grid min-w-0 gap-gutter-xl"
        noValidate
      >
        <GameGroup draft={draft} />
        <Card className="gap-gutter-md max-sm:p-gutter-md">
          <CardHeader>
            <h2 className="text-title-md">2. Qual é seu orçamento máximo?</h2>
          </CardHeader>
          <CardBody>
            <BudgetEditor
              key={draft.version}
              ref={budgetEditor}
              defaultCents={draft.answers.budgetCents}
              onBudgetChange={(cents) => {
                consultation.preserveEditingFocus();
                draft.change({ budgetCents: cents });
              }}
              showError={draft.showBudgetError}
            />
          </CardBody>
        </Card>
        <PriorityGroup draft={draft} />
        <GuidedFormControls {...controls} onDiscard={discard} />
      </form>
    </section>
  );
}
function GuidedResultSection({
  consultation,
  actions,
  budgetEditor,
  onEdit,
  children,
}: GuidedResultSectionProps) {
  const { wait, outcome, saveSelection } = consultation;
  if (!outcome) return children;
  const { runId, request, result, demo, attemptId, restore, lastExit } =
    outcome;
  const game = games[request.game].label;
  const priority = priorities[request.priority].label;
  const recommended = result.status === "recommended";
  return (
    <>
      {actions.editing && (
        <p
          role="status"
          className="mb-gutter-sm rounded-md border border-outline-variant bg-surface-container-low p-gutter-md text-body-sm text-on-surface-variant"
        >
          {recommended ? "Esta recomendação" : "Esta consulta"} é para {game},
          com prioridade para {priority.toLowerCase()} e teto de{" "}
          {formatBrlFromCents(request.budgetCents)}. Confirme ou descarte suas
          alterações para continuar.
        </p>
      )}
      <GuidedResult
        key={runId}
        result={result}
        restoring={Boolean(restore)}
        restoredSelection={restore?.selection}
        onSaveSelection={(selection) => saveSelection(runId, selection)}
        exitStopped={lastExit?.status === "blocked" && !recommended}
        exitContext={
          demo && {
            ...demo,
            submission: { attemptId, request },
            apply: (id, updated, exit) =>
              consultation.applyReconfirmation(id, updated, exit, runId),
          }
        }
        offersDisabled={Boolean(wait || actions.editing)}
        budgetCents={request.budgetCents}
        shouldFocus={!wait && outcome.shouldFocus}
        onReconsult={consultation.reconsult}
        onRecover={consultation.recover}
        profile={`${game} · ${priority} · ${request.resolution}`}
        onEditBudget={(cents) => budgetEditor.current?.edit(cents)}
        onEdit={onEdit}
      />
    </>
  );
}

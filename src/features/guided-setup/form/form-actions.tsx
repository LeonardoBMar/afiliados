import { useSyncExternalStore, useEffect, useRef, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { z } from "zod";
import { focusAndScroll } from "@/lib/focus";
import { Button } from "@/components/ui/button";
import { gamingGuidedRequestSchema } from "@/features/catalog/schemas";
import type { GuidedAnswers } from "@/features/recommendations/url-answers";
import type { GuidedConsultationResult } from "../schemas";
import type * as Preferences from "./guided-preferences";
import type { useGuidedConsultation } from "../consultation/use-guided-consultation";
import { sameGuidedAnswers } from "../session/guided-session";
const confirmationLabels = {
  pending: "Procurando configuração…",
  recommended: "Configuração atualizada",
  "over-budget": "Consulta concluída",
  unavailable: "Consulta concluída",
  error: "Respostas confirmadas",
} satisfies Record<"pending" | GuidedConsultationResult["status"], string>;

const fields = [
  { key: "game", name: "jogo" },
  { key: "budgetCents", name: "orcamento" },
  { key: "priority", name: "prioridade" },
] as const;

function validateAnswers(answers: GuidedAnswers) {
  const parsed = gamingGuidedRequestSchema.safeParse({
    ...answers,
    resolution: "1080p",
  });
  if (parsed.success) return { request: parsed.data };
  const errors = z.flattenError(parsed.error).fieldErrors;
  return { field: fields.find(({ key }) => errors[key]) };
}

export function focusControl(control: HTMLInputElement | null | undefined) {
  focusAndScroll(control, "nearest", control?.closest("label") ?? null);
}

const subscribeToHydration = () => () => {};

type Consultation = ReturnType<typeof useGuidedConsultation>;

function submissionState(answers: GuidedAnswers, consultation: Consultation) {
  const { confirmed, wait, outcome } = consultation;
  const stillConfirmed = sameGuidedAnswers(confirmed, answers);
  const editing = stillConfirmed ? null : confirmed;
  const announced = stillConfirmed && outcome?.result.status !== "error";
  const status = outcome && !wait ? outcome.result.status : "pending";
  const submitLabel = stillConfirmed
    ? confirmationLabels[status]
    : confirmed
      ? "Atualizar recomendação"
      : "Encontrar meu PC";

  return { stillConfirmed, editing, announced, submitLabel };
}

export function useGuidedActions(
  draft: ReturnType<typeof Preferences.useGuidedDraft>,
  consultation: Consultation,
  focusGame: () => void,
) {
  // Antes de hidratar, o envio nativo substituiria a URL por um GET sem consulta.
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
  const { confirm, wait, expired, canUndo } = consultation;
  const { editing, ...state } = submissionState(draft.answers, consultation);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { request, field } = validateAnswers(draft.answers);
    if (request) {
      draft.setInvalid(undefined);
      confirm(request);
      return;
    }
    if (!field) return;
    const control = event.currentTarget.querySelector<HTMLInputElement>(
      `input[name="${field.name}"]`,
    );
    flushSync(() => draft.setInvalid(field.key));
    focusControl(control);
  }

  const submitButton = useRef<HTMLButtonElement>(null);
  const focusSubmit = () => submitButton.current?.focus();
  const undoButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (expired) focusSubmit();
  }, [expired]);

  function discard(answers: GuidedAnswers) {
    draft.restore(answers);
    focusSubmit();
  }

  function undo() {
    flushSync(consultation.undoClear);
    focusSubmit();
  }

  function reset() {
    flushSync(() => {
      consultation.clear();
      draft.restore({});
    });
    if (undoButton.current) undoButton.current.focus();
    else focusGame();
  }

  const secondary = canUndo
    ? { ref: undoButton, onClick: undo, children: "Desfazer" }
    : { onClick: reset, children: "Limpar respostas" };
  return {
    editing,
    handleSubmit,
    expired,
    submitButton,
    hydrated,
    state,
    discard,
    secondary,
    wait,
  };
}

export function GuidedFormControls({
  editing,
  expired,
  submitButton,
  hydrated,
  state,
  discard,
  secondary,
  wait,
}: ReturnType<typeof useGuidedActions>) {
  return (
    <div className="grid gap-gutter-sm">
      {expired && (
        <p role="status" className="text-body-sm text-on-surface-variant">
          Sua consulta anterior expirou. Mantivemos suas respostas para você
          encontrar uma configuração atualizada.
        </p>
      )}
      <Button
        ref={submitButton}
        disabled={!hydrated}
        type="submit"
        size="lg"
        aria-disabled={state.stillConfirmed || undefined}
      >
        {state.submitLabel}
      </Button>
      <div className="flex flex-wrap gap-x-gutter-sm">
        {editing && (
          <Button tone="neutral" onClick={() => discard(editing)}>
            Descartar alterações
          </Button>
        )}
        <Button tone="neutral" {...secondary} />
      </div>
      <p role="status" className="sr-only">
        {wait === "initial" &&
          "Procurando uma configuração para suas escolhas."}
      </p>
      <p className="text-body-sm text-success empty:sr-only">
        {state.announced && "Respostas confirmadas."}
      </p>
    </div>
  );
}

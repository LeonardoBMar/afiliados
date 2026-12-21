"use client";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { z } from "zod";
import { gamingGuidedRequestSchema } from "@/features/catalog/schemas";
import { focusAndScroll } from "@/lib/focus";
import { sameGuidedAnswers } from "../session/guided-session";
import type { useGuidedConsultation } from "../consultation/use-guided-consultation";
import type { GuidedConsultationResult } from "../schemas";
import type { useGuidedDraft } from "./use-guided-draft";
import type { GuidedAnswers } from "@/features/recommendations/url-answers";
import type { FormEvent } from "react";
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

function subscribeToHydration() {
  return () => {};
}

type Consultation = ReturnType<typeof useGuidedConsultation>;

function submissionState(answers: GuidedAnswers, consultation: Consultation) {
  const { confirmed, wait, outcome } = consultation;
  const stillConfirmed = sameGuidedAnswers(confirmed, answers);
  const editing = stillConfirmed ? null : confirmed;
  const announced = stillConfirmed && outcome?.result.status !== "error";
  const status = outcome && !wait ? outcome.result.status : "pending";
  const actionLabel = confirmed ? "Atualizar recomendação" : "Encontrar meu PC";
  const submitLabel = stillConfirmed ? confirmationLabels[status] : actionLabel;

  return { stillConfirmed, editing, announced, submitLabel };
}

export function useGuidedActions(
  draft: ReturnType<typeof useGuidedDraft>,
  consultation: Consultation,
  focusGame: () => void,
) {
  // Antes de hidratar, o envio nativo substituiria a URL por um GET sem consulta.
  const hydrated = useHydrated();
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

  const { submitButton, focusSubmit } = useSubmitFocus(expired);
  const undoButton = useRef<HTMLButtonElement>(null);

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

function useHydrated() {
  return useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
}
function useSubmitFocus(expired: boolean) {
  const submitButton = useRef<HTMLButtonElement>(null);
  function focusSubmit() {
    submitButton.current?.focus();
  }
  useEffect(() => {
    if (expired) focusSubmit();
  }, [expired]);
  return { submitButton, focusSubmit };
}

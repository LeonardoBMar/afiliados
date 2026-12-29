"use client";
import { useEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { focusAndScroll } from "@/lib/focus";
import { useHydrated } from "@/lib/use-hydrated";
import { presentedResult } from "../consultation/consultation-response";
import { guidedPurchaseRequestSchema } from "../schemas";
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

function parseAnswers({
  purpose,
  game,
  priority,
  workload,
  budgetCents,
  preference,
  readyOnly,
}: GuidedAnswers) {
  const purchase = {
    ...(preference && { preference }),
    ...(readyOnly && { readyOnly }),
  };
  return guidedPurchaseRequestSchema.safeParse(
    purpose === "study-work"
      ? { purpose, workload, budgetCents, ...purchase }
      : { game, priority, budgetCents, resolution: "1080p", ...purchase },
  );
}
function validateAnswers(answers: GuidedAnswers) {
  const { purpose, game, workload } = answers;
  if (!purpose)
    return { field: { key: "purpose", name: "finalidade" } as const };
  const parsed = parseAnswers(answers);
  if (parsed.success) return { request: parsed.data };
  if (purpose === "gaming" && !game)
    return { field: { key: "game", name: "jogo" } as const };
  if (purpose === "study-work" && !workload)
    return { field: { key: "workload", name: "uso" } as const };
  if (parsed.error.issues.some((issue) => issue.path[0] === "budgetCents"))
    return { field: { key: "budgetCents", name: "orcamento" } as const };
  return { field: { key: "priority", name: "prioridade" } as const };
}

export function focusControl(control: HTMLInputElement | null | undefined) {
  focusAndScroll(control, "nearest", control?.closest("label") ?? null);
}

type Consultation = ReturnType<typeof useGuidedConsultation>;

function submissionState(answers: GuidedAnswers, consultation: Consultation) {
  const { confirmed, wait, outcome } = consultation;
  const stillConfirmed = sameGuidedAnswers(confirmed, answers);
  const editing = stillConfirmed ? null : confirmed;
  const status =
    outcome && !wait
      ? presentedResult(outcome.result, consultation.displayed).status
      : "pending";
  const announced = stillConfirmed && status !== "error";
  const actionLabel = confirmed ? "Atualizar recomendação" : "Encontrar meu PC";
  const submitLabel = stillConfirmed ? confirmationLabels[status] : actionLabel;

  return { stillConfirmed, editing, announced, submitLabel };
}

export function useGuidedActions(
  draft: ReturnType<typeof useGuidedDraft>,
  consultation: Consultation,
  focusPreference: () => void,
) {
  // Antes de hidratar, o envio nativo substituiria a URL por um GET sem consulta.
  const hydrated = useHydrated();
  const { confirm, wait, expired, canUndo } = consultation;
  const { editing, ...state } = submissionState(draft.answers, consultation);

  function submit(event: FormEvent<HTMLFormElement>) {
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
    else focusPreference();
  }

  const secondary = canUndo
    ? { ref: undoButton, onClick: undo, children: "Desfazer" }
    : { onClick: reset, children: "Limpar respostas" };
  return {
    editing,
    submit,
    expired,
    submitButton,
    hydrated,
    state,
    discard,
    secondary,
    wait,
  };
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

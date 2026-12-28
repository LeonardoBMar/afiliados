"use client";
import { useReducer } from "react";
import type { GuidedAnswers } from "@/features/recommendations/url-answers";
function normalizeAnswers({
  purpose,
  workload,
  game,
  priority,
  budgetCents,
  preference,
  readyOnly,
}: GuidedAnswers): GuidedAnswers {
  const purchase = { preference, readyOnly };
  if (purpose === "study-work")
    return { purpose, workload, budgetCents, ...purchase };
  if (game || priority || purpose === "gaming")
    return { purpose: "gaming", game, priority, budgetCents, ...purchase };
  return { budgetCents, ...purchase };
}
type Field = keyof GuidedAnswers;
type Draft = {
  answers: GuidedAnswers;
  version: number;
  invalid?: Field;
  gameVisited?: boolean;
  priorityVisited?: boolean;
};
type Action =
  | { type: "change" | "restore"; answers: GuidedAnswers }
  | { type: "invalid"; field?: Field }
  | { type: "visitGame" | "visitPriority" };
export function useGuidedDraft(initial: GuidedAnswers = {}) {
  const [draft, dispatch] = useReducer(reduceDraft, {
    answers: normalizeAnswers(initial),
    version: 0,
  });
  const { answers, version, gameVisited, priorityVisited, invalid } = draft;
  const { game, priority } = answers;
  return {
    answers,
    invalid,
    version,
    setInvalid(field?: Field) {
      dispatch({ type: "invalid", field });
    },
    change(answers: GuidedAnswers) {
      dispatch({ type: "change", answers });
    },
    restore(answers: GuidedAnswers) {
      dispatch({ type: "restore", answers });
    },
    visitGame() {
      dispatch({ type: "visitGame" });
    },
    visitPriority() {
      dispatch({ type: "visitPriority" });
    },
    showGameError: (gameVisited || invalid === "game") && !game,
    showPriorityError: (priorityVisited || invalid === "priority") && !priority,
    showBudgetError: invalid === "budgetCents",
  };
}
function reduceDraft(state: Draft, action: Action): Draft {
  switch (action.type) {
    case "restore":
      return {
        answers: normalizeAnswers(action.answers),
        version: state.version + 1,
      };
    case "change":
      if (action.answers.purpose)
        return {
          version: state.version,
          answers: {
            budgetCents: state.answers.budgetCents,
            purpose: action.answers.purpose,
            preference: state.answers.preference,
            readyOnly: state.answers.readyOnly,
          },
        };
      return {
        ...state,
        answers: { ...state.answers, ...action.answers },
        invalid:
          state.invalid && state.invalid in action.answers
            ? undefined
            : state.invalid,
      };
    case "invalid":
      return { ...state, invalid: action.field };
    case "visitGame":
      return { ...state, gameVisited: true };
    case "visitPriority":
      return { ...state, priorityVisited: true };
  }
}

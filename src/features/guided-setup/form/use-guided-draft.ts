"use client";
import { useReducer } from "react";
import type { GuidedAnswers } from "@/features/recommendations/url-answers";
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
    answers: initial,
    version: 0,
  });
  const {
    answers: { game, budgetCents, priority },
    version,
    gameVisited,
    priorityVisited,
    invalid,
  } = draft;
  return {
    answers: { game, budgetCents, priority },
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
      return { answers: action.answers, version: state.version + 1 };
    case "change":
      return {
        ...state,
        answers: { ...state.answers, ...action.answers },
        invalid:
          state.invalid === "budgetCents" && "budgetCents" in action.answers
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

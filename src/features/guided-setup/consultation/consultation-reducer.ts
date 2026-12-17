import type { GamingGuidedRequest } from "@/features/catalog/schemas";
import type { WaitStage } from "./consultation-runner";
import type {
  GuidedDemoContext,
  GuidedSession,
} from "../session/guided-session";
import type { GuidedConsultationResult } from "../schemas";
import type { ExitOutcome } from "../offers/use-guided-exit";

type Outcome = {
  demo?: GuidedDemoContext;
  restore?: Pick<GuidedSession, "selection" | "position">;
  runId: number;
  lastExit?: ExitOutcome;
  hasOpened?: boolean;
  attemptId: string;
  request: GamingGuidedRequest;
  result: GuidedConsultationResult;
  shouldFocus: boolean;
};

type EmptyPhase = "idle" | "cleared" | "expired";
type Execution = {
  runId: number;
  request: GamingGuidedRequest;
};

export type ConsultationState = { metricsScope?: string } & (
  | { phase: EmptyPhase; outcome?: never }
  | {
      phase: "pending";
      execution: Execution;
      wait: WaitStage;
      outcome?: Outcome;
    }
  | { phase: "settled"; outcome: Outcome }
);

export type Action =
  | { type: "reset"; phase: EmptyPhase }
  | { type: "started"; execution: Execution; scope?: string }
  | { type: "waiting"; runId: number; wait: WaitStage }
  | { type: "finished"; outcome: Outcome }
  | {
      type: "reconfirmed";
      runId: number;
      result: GuidedConsultationResult;
      lastExit: ExitOutcome;
    };

function isPending(
  state: ConsultationState,
  runId: number,
): state is Extract<ConsultationState, { phase: "pending" }> {
  return state.phase === "pending" && state.execution.runId === runId;
}

function reconfirm(
  state: ConsultationState,
  { runId, result, lastExit }: Extract<Action, { type: "reconfirmed" }>,
): ConsultationState {
  if (
    state.phase !== "settled" ||
    state.outcome.runId !== runId ||
    state.outcome.result.status !== "recommended"
  )
    return state;
  return {
    ...state,
    outcome: {
      ...state.outcome,
      hasOpened:
        state.outcome.hasOpened === true || lastExit.status === "opened",
      result,
      shouldFocus: result.status !== "recommended",
      lastExit,
    },
  };
}

export function consultationReducer(
  state: ConsultationState,
  action: Action,
): ConsultationState {
  const { metricsScope } = state;
  switch (action.type) {
    case "reset":
      return { phase: action.phase, metricsScope };
    case "started":
      return {
        phase: "pending",
        execution: action.execution,
        wait: "initial",
        metricsScope: action.scope ?? metricsScope,
        // O painel anterior permanece montado e inerte durante a atualização.
        outcome: state.outcome,
      };
    case "waiting":
      return isPending(state, action.runId)
        ? { ...state, wait: action.wait }
        : state;
    case "finished":
      return isPending(state, action.outcome.runId)
        ? { phase: "settled", metricsScope, outcome: action.outcome }
        : state;
    case "reconfirmed":
      return reconfirm(state, action);
  }
}

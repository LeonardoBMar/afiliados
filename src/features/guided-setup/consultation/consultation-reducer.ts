import type { GamingGuidedRequest } from "@/features/catalog/schemas";
import type { ActiveAttempt } from "./attempt-lifecycle";
import type { WaitStage } from "./consultation-runner";
import type {
  GuidedDemoContext,
  GuidedSession,
} from "../session/guided-session";
import type { GuidedConsultationResult } from "../schemas";
import type { ExitOutcome } from "../offers/use-guided-exit";

export type Outcome = {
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
export type AttemptRecord = {
  runId: number;
  session: GuidedSession;
  restoring: boolean;
};

type SettledSnapshot = {
  attempt: AttemptRecord;
  outcome: Outcome;
};

export type ConsultationState = { metricsScope?: string } & (
  | { phase: EmptyPhase; attempt?: never; outcome?: never; previous?: never }
  | {
      phase: "pending";
      attempt: AttemptRecord;
      wait: WaitStage;
      previous?: SettledSnapshot;
      outcome?: never;
    }
  | { phase: "settled"; attempt: AttemptRecord; outcome: Outcome }
);

export type Action =
  | { type: "reset"; phase: EmptyPhase }
  | { type: "started"; attempt: AttemptRecord }
  | { type: "waiting"; runId: number; wait: WaitStage }
  | { type: "interrupted"; runId: number }
  | { type: "finished"; outcome: Outcome }
  | { type: "session-updated"; runId: number; session: GuidedSession }
  | {
      type: "reconfirmed";
      runId: number;
      result: GuidedConsultationResult;
      lastExit: ExitOutcome;
    };

export function activeAttempt(state: ConsultationState): ActiveAttempt | null {
  if (state.phase === "pending") return { ...state.attempt, status: "pending" };
  if (state.phase === "settled")
    return { ...state.attempt, status: state.outcome.result.status };
  return null;
}

export function visibleOutcome(state: ConsultationState): Outcome | undefined {
  if (state.phase === "settled") return state.outcome;
  if (state.phase === "pending") return state.previous?.outcome;
  return undefined;
}

function isPending(
  state: ConsultationState,
  runId: number,
): state is Extract<ConsultationState, { phase: "pending" }> {
  return state.phase === "pending" && state.attempt.runId === runId;
}

function previousSnapshot(
  state: ConsultationState,
): SettledSnapshot | undefined {
  if (state.phase === "settled")
    return { attempt: state.attempt, outcome: state.outcome };
  if (state.phase === "pending") return state.previous;
  return undefined;
}

function interrupt(state: ConsultationState, runId: number): ConsultationState {
  if (!isPending(state, runId)) return state;
  const { metricsScope, previous } = state;
  return previous
    ? { phase: "settled", metricsScope, ...previous }
    : { phase: "idle", metricsScope };
}

function updateSession(
  state: ConsultationState,
  { runId, session }: Extract<Action, { type: "session-updated" }>,
): ConsultationState {
  if (state.phase === "pending" && state.attempt.runId === runId)
    return { ...state, attempt: { ...state.attempt, session } };
  if (state.phase === "settled" && state.attempt.runId === runId)
    return { ...state, attempt: { ...state.attempt, session } };
  return state;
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

function start(
  state: ConsultationState,
  attempt: AttemptRecord,
): ConsultationState {
  return {
    phase: "pending",
    attempt,
    wait: "initial",
    metricsScope: attempt.session.demo?.scope ?? state.metricsScope,
    // O painel anterior permanece montado e inerte durante a atualização.
    previous: previousSnapshot(state),
  };
}

function finish(state: ConsultationState, outcome: Outcome): ConsultationState {
  if (!isPending(state, outcome.runId)) return state;
  return {
    phase: "settled",
    metricsScope: state.metricsScope,
    attempt: state.attempt,
    outcome,
  };
}

function setWait(
  state: ConsultationState,
  { runId, wait }: Extract<Action, { type: "waiting" }>,
): ConsultationState {
  return isPending(state, runId) ? { ...state, wait } : state;
}

export function consultationReducer(
  state: ConsultationState,
  action: Action,
): ConsultationState {
  switch (action.type) {
    case "reset":
      return { phase: action.phase, metricsScope: state.metricsScope };
    case "started":
      return start(state, action.attempt);
    case "waiting":
      return setWait(state, action);
    case "interrupted":
      return interrupt(state, action.runId);
    case "finished":
      return finish(state, action.outcome);
    case "session-updated":
      return updateSession(state, action);
    case "reconfirmed":
      return reconfirm(state, action);
  }
}

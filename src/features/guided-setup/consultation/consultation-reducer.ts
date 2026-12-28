import { presentedResult } from "./consultation-response";
import type { ExitOutcome } from "../offers/use-guided-exit";
import type {
  GuidedConsultationResult,
  GuidedPurchaseRequest as GuidedRequest,
} from "../schemas";
import type {
  GuidedDemoContext,
  GuidedSession,
} from "../session/guided-session";
import type { ActiveAttempt } from "./attempt-lifecycle";
import type { WaitStage } from "./consultation-runner";

export type Outcome = {
  demo?: GuidedDemoContext;
  restore?: Pick<GuidedSession, "position">;
  runId: number;
  lastExit?: ExitOutcome;
  hasOpened?: boolean;
  attemptId: string;
  request: GuidedRequest;
  result: GuidedConsultationResult;
  shouldFocus: boolean;
};

type EmptyPhase = "idle" | "cleared" | "expired";
export type AttemptRecord = {
  runId: number;
  session: GuidedSession;
  restoring: boolean;
};

export type ConsultationState = { metricsScope?: string } & (
  | { phase: EmptyPhase; attempt?: never; outcome?: never; previous?: never }
  | {
      phase: "pending";
      attempt: AttemptRecord;
      wait: WaitStage;
      previous?: Outcome;
      interrupted?: boolean;
      outcome?: never;
    }
  | { phase: "settled"; attempt: AttemptRecord; outcome: Outcome }
);

export type Action =
  | { type: "reset"; phase: EmptyPhase }
  | { type: "started"; attempt: AttemptRecord }
  | { type: "waiting"; runId: number; wait: WaitStage }
  | { type: "interrupted"; runId: number }
  | { type: "editing" }
  | { type: "finished"; outcome: Outcome }
  | { type: "session-updated"; runId: number; session: GuidedSession }
  | {
      type: "reconfirmed";
      runId: number;
      result: GuidedConsultationResult;
      lastExit: ExitOutcome;
    };

export function activeAttempt(state: ConsultationState): ActiveAttempt | null {
  if (state.phase === "pending" && !state.interrupted)
    return { ...state.attempt, status: "pending" };
  if (state.phase === "settled")
    return {
      ...state.attempt,
      status: presentedResult(
        state.outcome.result,
        state.attempt.session.displayed,
      ).status,
    };
  return null;
}

export function visibleOutcome(state: ConsultationState): Outcome | undefined {
  if (state.phase === "settled") return state.outcome;
  if (state.phase === "pending") return state.previous;
  return undefined;
}

export function consultationView(state: ConsultationState) {
  return {
    metricsScope: state.metricsScope,
    outcome: visibleOutcome(state),
    displayed: state.attempt?.session.displayed,
    selection: state.attempt?.session.selection,
    canUndo: state.phase === "cleared",
    expired: state.phase === "expired",
    confirmed: state.attempt?.session.submission.request ?? null,
    wait: state.phase === "pending" ? state.wait : undefined,
    pendingRunId: state.phase === "pending" ? state.attempt.runId : undefined,
  };
}

function isPending(
  state: ConsultationState,
  runId: number,
): state is Extract<ConsultationState, { phase: "pending" }> {
  return (
    state.phase === "pending" &&
    !state.interrupted &&
    state.attempt.runId === runId
  );
}

function interrupt(state: ConsultationState, runId: number): ConsultationState {
  // A entrada do histórico continua sendo a nova consulta até a restauração.
  return isPending(state, runId) ? { ...state, interrupted: true } : state;
}

function updateSession(
  state: ConsultationState,
  { runId, session }: Extract<Action, { type: "session-updated" }>,
): ConsultationState {
  if (isPending(state, runId))
    return { ...state, attempt: { ...state.attempt, session } };
  if (state.phase === "settled" && state.attempt.runId === runId) {
    const changed = state.attempt.session.displayed !== session.displayed;
    return {
      ...state,
      attempt: { ...state.attempt, session },
      outcome: changed
        ? { ...state.outcome, shouldFocus: true }
        : state.outcome,
    };
  }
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
  const { choice, configuration } = state.outcome.result;
  const changed =
    result.status !== "recommended" ||
    configuration.id !== result.configuration.id ||
    configuration.revision !== result.configuration.revision;
  const current =
    changed && choice ? { ...choice, comparison: undefined } : choice;
  return {
    ...state,
    outcome: {
      ...state.outcome,
      hasOpened:
        state.outcome.hasOpened === true || lastExit.status === "opened",
      result: current ? { ...result, choice: current } : result,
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
    previous: visibleOutcome(state),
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

function preserveEditingFocus(state: ConsultationState): ConsultationState {
  if (state.phase !== "settled" || !state.outcome.shouldFocus) return state;
  return { ...state, outcome: { ...state.outcome, shouldFocus: false } };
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
    case "editing":
      return preserveEditingFocus(state);
    case "finished":
      return finish(state, action.outcome);
    case "session-updated":
      return updateSession(state, action);
    case "reconfirmed":
      return reconfirm(state, action);
  }
}

// Uma mudança apenas de rolagem ou foco não altera o conteúdo do painel.
export function changesPresentation(action: Action, saved?: GuidedSession) {
  return (
    action.type !== "session-updated" ||
    action.session.selection !== saved?.selection ||
    action.session.displayed !== saved?.displayed
  );
}

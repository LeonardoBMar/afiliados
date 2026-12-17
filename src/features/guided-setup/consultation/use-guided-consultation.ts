"use client";
import { recordMetric } from "../metrics/metrics-client";
import type { ExitOutcome } from "../offers/use-guided-exit";
import { useEffect, useReducer, useRef } from "react";
import type { GamingGuidedRequest } from "@/features/catalog/schemas";
import {
  execute,
  readerFor,
  type ExecutionHandle,
} from "./consultation-execution";
import {
  consultationReducer,
  type ConsultationState,
} from "./consultation-reducer";
import type { GuidedAnswers } from "../../recommendations/url-answers";
import { useGuidedHistory } from "../session/use-guided-history";
import {
  sameGuidedAnswers,
  type GuidedDemoContext,
  type GuidedPosition,
  type GuidedSavedSelection,
  type GuidedSession,
} from "../session/guided-session";
import type {
  GuidedConsultationAction,
  GuidedConsultationResult,
} from "../schemas";

type Options = {
  demo?: GuidedDemoContext;
  consultAction?: GuidedConsultationAction;
  onNavigate: (answers: GuidedAnswers) => void;
};

function describeAttempt(
  handle: ExecutionHandle | null,
  outcome: ConsultationState["outcome"],
) {
  if (!handle) return null;
  const { runId, session, restoring } = handle;
  const status =
    outcome?.runId === runId ? outcome.result.status : ("pending" as const);
  return { runId, session, restoring, status };
}

function useExecution(demo?: GuidedDemoContext) {
  const [state, dispatch] = useReducer(consultationReducer, {
    phase: "idle",
    metricsScope: demo?.scope,
  });
  const active = useRef<ExecutionHandle>(null);
  const runCount = useRef(0);
  const execution = state.phase === "pending" ? state.execution : undefined;
  // A limpeza da montagem inicial não deve cancelar um envio feito durante a hidratação.
  useEffect(() => {
    const handle = active.current;
    if (handle?.runId === execution?.runId) return handle?.stop;
  }, [execution]);

  function reset(phase: "idle" | "expired" | "cleared") {
    active.current?.stop?.();
    active.current = null;
    dispatch({ type: "reset", phase });
  }

  function start(
    session: GuidedSession,
    restoring: boolean,
    read: GuidedConsultationAction,
  ) {
    active.current?.stop?.();
    const runId = ++runCount.current;
    const current: ExecutionHandle = {
      session,
      runId,
      restoring,
      shouldFocus: !restoring,
    };
    active.current = current;
    current.stop = execute(current, read, dispatch, () => {
      if (active.current === current) active.current = null;
    });
    dispatch({
      type: "started",
      execution: { runId, request: session.submission.request },
      scope: session.demo?.scope,
    });
  }

  function preserveEditingFocus() {
    if (active.current) active.current.shouldFocus = false;
  }
  return {
    state,
    pending: execution,
    dispatch,
    reset,
    start,
    currentAttempt: () => describeAttempt(active.current, state.outcome),
    preserveEditingFocus,
    updateSession(session: GuidedSession) {
      if (active.current) active.current.session = session;
    },
  };
}

export function useGuidedConsultation({
  demo,
  consultAction,
  onNavigate,
}: Options) {
  const execution = useExecution(demo);
  const history = useGuidedHistory({
    active: execution.currentAttempt,
    reset: execution.reset,
    onNavigate,
    onRestore: (session) => run(session, true),
  });

  function run(session: GuidedSession, restoring = false) {
    const read = readerFor(session, restoring, consultAction);
    if (!read) return;
    history.save(session);
    execution.start(session, restoring, read);
  }

  function save(session: GuidedSession) {
    execution.updateSession(session);
    history.save(session);
  }

  const { state, currentAttempt } = execution;
  const { metricsScope, outcome } = state;
  return {
    metricsScope,
    outcome,
    canUndo: state.phase === "cleared",
    expired: state.phase === "expired",
    confirmed: execution.pending?.request ?? outcome?.request ?? null,
    wait: state.phase === "pending" ? state.wait : undefined,
    preserveEditingFocus: execution.preserveEditingFocus,
    clear: history.clear,
    undoClear: history.undoClear,
    ...attemptActions(execution, history, run, demo),
    saveSelection(runId: number, selection: GuidedSavedSelection) {
      const current = currentAttempt();
      if (current?.runId === runId) save({ ...current.session, selection });
    },
    savePosition(position: GuidedPosition) {
      const current = currentAttempt();
      if (!current || current.status === "pending") return;
      const { session } = current;
      const focus = position.focus ?? session.position?.focus;
      save({ ...session, position: { ...position, focus } });
    },
  };
}

function attemptActions(
  { currentAttempt, dispatch, state }: ReturnType<typeof useExecution>,
  history: ReturnType<typeof useGuidedHistory>,
  run: (session: GuidedSession, restoring?: boolean) => void,
  demo?: GuidedDemoContext,
) {
  function newAttempt(request: GamingGuidedRequest) {
    const { metricsScope } = state;
    const context =
      currentAttempt()?.session.demo ??
      (demo && metricsScope ? { ...demo, scope: metricsScope } : demo);
    const startedAt = Date.now();
    const submission = { attemptId: crypto.randomUUID(), request };
    const entryKey = history.push(submission, startedAt);
    if (context)
      recordMetric(context.scope, {
        type: "started",
        confirmedAt: new Date(startedAt).toISOString(),
        attemptId: submission.attemptId,
        game: request.game,
        priority: request.priority,
      });
    run({ entryKey, submission, startedAt, demo: context });
  }
  return {
    confirm(request: GamingGuidedRequest) {
      const previous = currentAttempt()?.session.submission.request ?? null;
      if (!sameGuidedAnswers(previous, request)) newAttempt(request);
    },
    applyReconfirmation(
      attemptId: string,
      result: GuidedConsultationResult,
      lastExit: ExitOutcome,
      runId?: number,
    ) {
      const current = currentAttempt();
      if (
        current?.session.submission.attemptId !== attemptId ||
        (runId !== undefined && runId !== current.runId)
      )
        return;
      dispatch({ type: "reconfirmed", runId: current.runId, result, lastExit });
    },
    reconsult() {
      const current = currentAttempt();
      if (!current || !reconsultable.has(current.status)) return;
      newAttempt(current.session.submission.request);
    },
    recover() {
      const current = currentAttempt();
      if (current?.status !== "error") return;
      if (!history.expireIfNeeded(current.session))
        run(current.session, current.restoring);
    },
  };
}

const reconsultable = new Set(["over-budget", "unavailable", "recommended"]);

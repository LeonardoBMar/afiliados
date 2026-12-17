"use client";
import { useEffect, useReducer, useRef, type RefObject } from "react";
import type { GamingGuidedRequest } from "@/features/catalog/schemas";
import type { GuidedAnswers } from "@/features/recommendations/url-answers";
import { recordMetric } from "../metrics/metrics-client";
import type { ExitOutcome } from "../offers/use-guided-exit";
import type {
  GuidedConsultationAction,
  GuidedConsultationResult,
} from "../schemas";
import type {
  GuidedDemoContext,
  GuidedPosition,
  GuidedSavedSelection,
  GuidedSession,
} from "../session/guided-session";
import { useGuidedHistory } from "../session/use-guided-history";
import {
  decideConfirmation,
  decideReconfirmation,
  decideReconsult,
  decideRecovery,
  decideSavePosition,
  decideSaveSelection,
} from "./attempt-lifecycle";
import {
  execute,
  readerFor,
  type ActiveRunner,
} from "./consultation-execution";
import {
  activeAttempt,
  consultationReducer,
  visibleOutcome,
  type Action,
  type AttemptRecord,
} from "./consultation-reducer";

type Options = {
  demo?: GuidedDemoContext;
  consultAction?: GuidedConsultationAction;
  onNavigate: (answers: GuidedAnswers) => void;
};

function useExecutionCleanup(
  runnerRef: RefObject<ActiveRunner | null>,
  pendingRunId: number | undefined,
) {
  // A limpeza da montagem inicial não deve cancelar um envio feito durante a hidratação.
  useEffect(() => {
    const running = runnerRef.current;
    if (pendingRunId !== undefined && running?.runId === pendingRunId)
      return running.stop;
  }, [runnerRef, pendingRunId]);
}

function useConsultationMachine(demo?: GuidedDemoContext) {
  const [state, dispatch] = useReducer(consultationReducer, {
    phase: "idle",
    metricsScope: demo?.scope,
  });
  // Espelho síncrono do estado para coordenar cliques e eventos no mesmo tick.
  const stateRef = useRef(state);
  const runnerRef = useRef<ActiveRunner>(null);
  const runCount = useRef(0);
  useExecutionCleanup(
    runnerRef,
    state.phase === "pending" ? state.attempt.runId : undefined,
  );

  const send = (action: Action) => {
    stateRef.current = consultationReducer(stateRef.current, action);
    dispatch(action);
  };
  const stopRunner = () => {
    runnerRef.current?.stop?.();
    runnerRef.current = null;
  };
  const onInterrupt = (interruptedRunId: number) => {
    if (runnerRef.current?.runId === interruptedRunId) runnerRef.current = null;
    send({ type: "interrupted", runId: interruptedRunId });
  };

  function start(
    session: GuidedSession,
    restoring: boolean,
    read: GuidedConsultationAction,
  ) {
    stopRunner();
    const runId = ++runCount.current;
    const attempt: AttemptRecord = { runId, session, restoring };
    const runner: ActiveRunner = { runId, shouldFocus: !restoring };
    runnerRef.current = runner;
    send({ type: "started", attempt });
    runner.stop = execute(attempt, runner, read, { send, onInterrupt });
  }

  return {
    state,
    send,
    start,
    reset: (phase: "idle" | "expired" | "cleared") => {
      stopRunner();
      send({ type: "reset", phase });
    },
    updateSession: (runId: number, session: GuidedSession) => {
      stateRef.current = consultationReducer(stateRef.current, {
        type: "session-updated",
        runId,
        session,
      });
    },
    currentAttempt: () => activeAttempt(stateRef.current),
    metricsScope: () => stateRef.current.metricsScope,
    preserveEditingFocus: () => {
      if (runnerRef.current) runnerRef.current.shouldFocus = false;
    },
  };
}

type Machine = ReturnType<typeof useConsultationMachine>;
type History = ReturnType<typeof useGuidedHistory>;

function createNewSession(
  request: GamingGuidedRequest,
  history: History,
  context?: GuidedDemoContext,
): GuidedSession {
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
  return { entryKey, submission, startedAt, demo: context };
}

function createAttemptActions(
  machine: Machine,
  history: History,
  run: (session: GuidedSession, restoring?: boolean) => void,
  demo?: GuidedDemoContext,
) {
  const startNew = (
    request: GamingGuidedRequest,
    context?: GuidedDemoContext,
  ) => run(createNewSession(request, history, context));

  return {
    confirm(request: GamingGuidedRequest) {
      const decision = decideConfirmation(
        machine.currentAttempt(),
        request,
        demo,
        machine.metricsScope(),
      );
      if (decision.type === "start-new")
        startNew(decision.request, decision.demo);
    },
    reconsult() {
      const decision = decideReconsult(
        machine.currentAttempt(),
        demo,
        machine.metricsScope(),
      );
      if (decision.type === "start-new")
        startNew(decision.request, decision.demo);
    },
    recover() {
      const decision = decideRecovery(machine.currentAttempt(), Date.now());
      if (decision.type === "expire") history.expire(decision.session);
      else if (decision.type === "retry")
        run(decision.session, decision.restoring);
    },
    applyReconfirmation(
      attemptId: string,
      result: GuidedConsultationResult,
      lastExit: ExitOutcome,
      runId?: number,
    ) {
      const decision = decideReconfirmation(
        machine.currentAttempt(),
        attemptId,
        runId,
      );
      if (decision.type === "apply")
        machine.send({
          type: "reconfirmed",
          runId: decision.runId,
          result,
          lastExit,
        });
    },
  };
}

export function useGuidedConsultation({
  demo,
  consultAction,
  onNavigate,
}: Options) {
  const machine = useConsultationMachine(demo);
  const history = useGuidedHistory({
    active: machine.currentAttempt,
    reset: machine.reset,
    onNavigate,
    onRestore: (session) => run(session, true),
  });

  function run(session: GuidedSession, restoring = false) {
    const read = readerFor(session, restoring, consultAction);
    if (!read) return;
    history.save(session);
    machine.start(session, restoring, read);
  }

  function persistSession(runId: number, session: GuidedSession) {
    machine.updateSession(runId, session);
    history.save(session);
  }

  const { state } = machine;
  return {
    metricsScope: state.metricsScope,
    outcome: visibleOutcome(state),
    canUndo: state.phase === "cleared",
    expired: state.phase === "expired",
    confirmed: activeAttempt(state)?.session.submission.request ?? null,
    wait: state.phase === "pending" ? state.wait : undefined,
    preserveEditingFocus: machine.preserveEditingFocus,
    clear: history.clear,
    undoClear: history.undoClear,
    ...createAttemptActions(machine, history, run, demo),
    saveSelection(runId: number, selection: GuidedSavedSelection) {
      const decision = decideSaveSelection(
        machine.currentAttempt(),
        runId,
        selection,
      );
      if (decision.type === "save")
        persistSession(decision.runId, decision.session);
    },
    savePosition(position: GuidedPosition) {
      const decision = decideSavePosition(machine.currentAttempt(), position);
      if (decision.type === "save")
        persistSession(decision.runId, decision.session);
    },
  };
}

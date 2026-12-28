"use client";
import { useEffect, useRef, useState } from "react";
import { recordMetric } from "../metrics/metrics-client";
import { metricProfile } from "../metrics/metrics-schemas";
import { useGuidedHistory } from "../session/use-guided-history";
import {
  decideConfirmation,
  decideDisplay,
  decideReconfirmation,
  decideReconsult,
  decideRecovery,
  decideSavePosition,
  decideSaveSelection,
} from "./attempt-lifecycle";
import { execute, readerFor } from "./consultation-execution";
import {
  activeAttempt,
  changesPresentation,
  consultationReducer,
  consultationView,
} from "./consultation-reducer";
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
import type { ActiveRunner } from "./consultation-execution";
import type {
  Action,
  AttemptRecord,
  ConsultationState,
} from "./consultation-reducer";
import type { GuidedRequest } from "@/features/catalog/schemas";
import type { GuidedAnswers } from "@/features/recommendations/url-answers";
import type { RefObject } from "react";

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
  // Eventos consecutivos consultam a mesma tentativa antes da próxima renderização.
  const initial: ConsultationState = {
    phase: "idle",
    metricsScope: demo?.scope,
  };
  const stateRef = useRef<ConsultationState>(initial);
  const [view, setView] = useState(() => consultationView(initial));
  const runnerRef = useRef<ActiveRunner>(null);
  const runCount = useRef(0);
  const { pendingRunId, ...presentation } = view;
  useExecutionCleanup(runnerRef, pendingRunId);

  function send(action: Action) {
    const next = consultationReducer(stateRef.current, action);
    if (next === stateRef.current) return;
    const saved = stateRef.current.attempt?.session;
    stateRef.current = next;
    if (changesPresentation(action, saved)) setView(consultationView(next));
  }
  function stopRunner() {
    runnerRef.current?.stop?.();
    runnerRef.current = null;
  }
  function onInterrupt(interruptedRunId: number) {
    if (runnerRef.current?.runId === interruptedRunId) runnerRef.current = null;
    send({ type: "interrupted", runId: interruptedRunId });
  }

  function start(
    session: GuidedSession,
    restoring: boolean,
    read: GuidedConsultationAction,
    expire: (session: GuidedSession) => void,
  ) {
    stopRunner();
    const runId = ++runCount.current;
    const attempt: AttemptRecord = { runId, session, restoring };
    const runner: ActiveRunner = { runId, shouldFocus: !restoring };
    runnerRef.current = runner;
    send({ type: "started", attempt });
    runner.stop = execute(attempt, runner, read, { send, onInterrupt, expire });
  }

  return {
    view: presentation,
    send,
    start,
    reset(phase: "idle" | "expired" | "cleared") {
      stopRunner();
      send({ type: "reset", phase });
    },
    currentAttempt() {
      return activeAttempt(stateRef.current);
    },
    metricsScope() {
      return stateRef.current.metricsScope;
    },
    preserveEditingFocus() {
      if (runnerRef.current) runnerRef.current.shouldFocus = false;
    },
  };
}

type Machine = ReturnType<typeof useConsultationMachine>;
type History = ReturnType<typeof useGuidedHistory>;

function createNewSession(
  request: GuidedRequest,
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
      ...metricProfile(request),
    });
  return { entryKey, submission, startedAt, demo: context };
}

function createAttemptActions(
  machine: Machine,
  history: History,
  run: (session: GuidedSession, restoring?: boolean) => void,
  demo?: GuidedDemoContext,
) {
  function startNew(request: GuidedRequest, context?: GuidedDemoContext) {
    return run(createNewSession(request, history, context));
  }

  return {
    confirm(request: GuidedRequest) {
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
    machine.start(session, restoring, read, history.expire);
  }

  function persistSession(runId: number, session: GuidedSession) {
    machine.send({ type: "session-updated", runId, session });
    history.save(session);
  }

  return {
    ...machine.view,
    preserveEditingFocus() {
      machine.preserveEditingFocus();
      machine.send({ type: "editing" });
    },
    clear: history.clear,
    undoClear: history.undoClear,
    ...createAttemptActions(machine, history, run, demo),
    display(runId: number, displayed: NonNullable<GuidedSession["displayed"]>) {
      const decision = decideDisplay(
        machine.currentAttempt(),
        runId,
        displayed,
        Date.now(),
      );
      if (decision.type === "expire") history.expire(decision.session);
      if (decision.type === "save") persistSession(runId, decision.session);
    },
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

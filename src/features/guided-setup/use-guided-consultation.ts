"use client";

import { recordMetric } from "./metrics-client";
import type { ExitOutcome } from "./use-guided-exit";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  profileKey,
  type GamingGuidedRequest,
} from "@/features/catalog/schemas";
import {
  connectionFailure,
  requestGuidedConsultation,
} from "./consultation-client";
import type { GuidedAnswers } from "../recommendations/url-answers";
import {
  expireGuidedSession,
  forgetGuidedSession,
  pruneGuidedSessions,
  readGuidedEntry,
  sameGuidedAnswers,
  saveGuidedSession,
  guidedSessionExpired,
  writeGuidedEntry,
  type GuidedDemoContext,
  type GuidedPosition,
  type GuidedSavedSelection,
  type GuidedSession,
} from "./guided-session";
import {
  matchesBudget,
  guidedConsultationResultSchema,
  type GuidedConsultationAction,
  type GuidedConsultationResult,
  type GuidedSubmission,
} from "./schemas";

const deadlineMs = 10_000;
type WaitStage = "initial" | "skeleton" | "slow";
type Attempt = {
  session: GuidedSession;
  runId: number;
  restoring: boolean;
  stop?: () => void;
  status: "pending" | GuidedConsultationResult["status"];
  shouldFocus: boolean;
};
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

function invalidResponse(): GuidedConsultationResult {
  return { status: "error", reason: "invalid-response" };
}

async function readResult(
  read: GuidedConsultationAction,
  submission: GuidedSession["submission"],
  signal: AbortSignal,
): Promise<GuidedConsultationResult> {
  const { request } = submission;
  let raw: unknown;
  try {
    raw = await read(submission, signal);
  } catch {
    return connectionFailure();
  }

  const parsed = guidedConsultationResultSchema.safeParse(raw);
  if (!parsed.success) return invalidResponse();
  const result = parsed.data;
  if (
    result.status === "recommended" &&
    (result.configuration.totalCents > request.budgetCents ||
      profileKey(result.configuration.evidence) !== profileKey(request))
  )
    return invalidResponse();
  if (
    result.status === "over-budget" &&
    !matchesBudget(result, request.budgetCents)
  )
    return invalidResponse();
  return result;
}

export function useGuidedConsultation({
  demo,
  consultAction,
  onNavigate,
}: {
  demo?: GuidedDemoContext;
  consultAction?: GuidedConsultationAction;
  onNavigate: (answers: GuidedAnswers) => void;
}) {
  const [confirmation, setConfirmation] = useState<{
    request: GamingGuidedRequest;
    stop: () => void;
  } | null>(null);
  const [outcome, setOutcome] = useState<Outcome>();
  const [metricsScope, setMetricsScope] = useState(demo?.scope);
  const [expired, setExpired] = useState(false);
  const [wait, setWait] = useState<WaitStage>();
  const active = useRef<Attempt>(null);
  const hasConnected = useRef(false);
  const history = useRef(new Map<string, GuidedSession>());
  const runCount = useRef(0);
  const undo = useRef<GuidedSession>(undefined);
  const [canUndo, setCanUndo] = useState(false);

  const restoreEntry = useEffectEvent((initial: boolean, fromPush = false) => {
    const entry = readGuidedEntry(history.current, Date.now());
    if (initial && !entry.session && !entry.expired) return;
    if (
      fromPush &&
      entry.session &&
      entry.session.entryKey === active.current?.session.entryKey
    )
      return;
    if (
      entry.session &&
      active.current?.restoring &&
      active.current.status === "pending" &&
      active.current.session.submission.attemptId ===
        entry.session.submission.attemptId
    )
      return;
    reset();
    onNavigate(entry.answers);
    if (entry.session) run(entry.session, true);
    else if (entry.expired) setExpired(true);
  });

  useEffect(() => {
    let mounted = true;
    const pathname = window.location.pathname;
    queueMicrotask(() => {
      if (!mounted) return;
      // O App Router pode reativar o formulário preservado para outra entrada.
      const initial = !hasConnected.current;
      hasConnected.current = true;
      if (!initial || !active.current) restoreEntry(initial);
    });
    const navigate = () => {
      if (window.location.pathname === pathname) restoreEntry(false);
    };
    const showPage = (event: PageTransitionEvent) => {
      if (event.persisted) navigate();
    };
    const navigation: unknown = Reflect.get(window, "navigation");
    const pushed = (event: Event) => {
      if (Reflect.get(event, "navigationType") !== "push") return;
      queueMicrotask(() => {
        if (mounted && window.location.pathname === pathname)
          restoreEntry(false, true);
      });
    };
    if (navigation instanceof EventTarget)
      navigation.addEventListener("currententrychange", pushed);
    window.addEventListener("popstate", navigate);
    window.addEventListener("pageshow", showPage);
    return () => {
      mounted = false;
      if (navigation instanceof EventTarget)
        navigation.removeEventListener("currententrychange", pushed);
      window.removeEventListener("popstate", navigate);
      window.removeEventListener("pageshow", showPage);
    };
  }, []);

  // A limpeza da montagem inicial não deve cancelar um envio feito durante a hidratação.
  useEffect(() => confirmation?.stop, [confirmation]);

  function reset() {
    active.current?.stop?.();
    active.current = null;
    undo.current = undefined;
    setCanUndo(false);
    setConfirmation(null);
    setOutcome(undefined);
    setWait(undefined);
    setExpired(false);
  }

  function run(session: GuidedSession, restoring = false) {
    const { submission } = session;
    const { demo: attemptDemo } = session;
    const read = attemptDemo
      ? (input: GuidedSubmission, signal: AbortSignal) =>
          requestGuidedConsultation(
            attemptDemo.scope,
            attemptDemo.scenario,
            input,
            signal,
            restoring,
          )
      : consultAction;
    if (!read) return;
    if (attemptDemo) setMetricsScope(attemptDemo.scope);
    const runId = ++runCount.current;
    saveGuidedSession(history.current, session, Date.now());
    active.current?.stop?.();
    const current: Attempt = {
      session,
      runId,
      restoring,
      status: "pending",
      shouldFocus: !restoring,
    };
    active.current = current;
    const initialFocus = document.activeElement;
    const controller = new AbortController();
    const deadline = performance.now() + deadlineMs;
    const timeout: GuidedConsultationResult = {
      status: "error",
      reason: "timeout",
    };

    setExpired(false);
    setWait("initial");

    const timers = [
      setTimeout(() => setWait("skeleton"), 300),
      setTimeout(() => setWait("slow"), 3000),
      setTimeout(() => finish(timeout), deadlineMs),
    ];
    current.stop = () => {
      if (
        attemptDemo &&
        current.status === "pending" &&
        !controller.signal.aborted
      )
        recordMetric(attemptDemo.scope, {
          type: "interrupted",
          attemptId: submission.attemptId,
        });
      window.removeEventListener("pagehide", stopOnHide);
      timers.forEach((timer) => clearTimeout(timer));
      controller.abort();
    };

    function stopOnHide() {
      current.stop?.();
    }
    window.addEventListener("pagehide", stopOnHide);
    setConfirmation({ request: submission.request, stop: current.stop });

    function finish(result: GuidedConsultationResult) {
      if (controller.signal.aborted) return;
      current.status = result.status;
      if (attemptDemo)
        recordMetric(attemptDemo.scope, {
          type: "presented",
          attemptId: submission.attemptId,
          result: result.status,
        });
      current.stop?.();
      const focus = document.activeElement;
      setWait(undefined);
      setOutcome({
        demo: attemptDemo,
        restore: restoring
          ? { selection: session.selection, position: session.position }
          : undefined,
        runId,
        attemptId: submission.attemptId,
        request: submission.request,
        result,
        shouldFocus:
          current.shouldFocus &&
          (focus === initialFocus || focus === document.body),
      });
    }

    async function consult(read: GuidedConsultationAction) {
      let result = await readResult(read, submission, controller.signal);
      if (controller.signal.aborted) return;
      if (
        result.status === "error" &&
        result.reason === "service-unavailable" &&
        performance.now() < deadline
      ) {
        result = await readResult(read, submission, controller.signal);
      }
      finish(performance.now() >= deadline ? timeout : result);
    }

    void consult(read);
  }

  function newAttempt(request: GamingGuidedRequest) {
    const startedAt = Date.now();
    const submission = { attemptId: crypto.randomUUID(), request };
    pruneGuidedSessions(history.current, startedAt);
    const session: GuidedSession = {
      entryKey:
        writeGuidedEntry("pushState", submission) ?? submission.attemptId,
      submission,
      demo:
        active.current?.session.demo ??
        (demo && metricsScope ? { ...demo, scope: metricsScope } : demo),
      startedAt,
    };
    undo.current = undefined;
    setCanUndo(false);
    if (session.demo)
      recordMetric(session.demo.scope, {
        type: "started",
        confirmedAt: new Date(startedAt).toISOString(),
        attemptId: submission.attemptId,
        game: request.game,
        priority: request.priority,
      });
    run(session);
  }

  return {
    metricsScope,
    canUndo,
    confirmed: confirmation?.request ?? null,
    expired,
    outcome,
    wait,
    preserveEditingFocus() {
      if (active.current) active.current.shouldFocus = false;
    },
    confirm(request: GamingGuidedRequest) {
      const previous = active.current?.session.submission.request ?? null;
      if (!sameGuidedAnswers(previous, request)) newAttempt(request);
    },
    applyReconfirmation(
      attemptId: string,
      result: GuidedConsultationResult,
      lastExit: ExitOutcome,
      runId?: number,
    ) {
      const current = active.current;
      if (
        current?.session.submission.attemptId !== attemptId ||
        (runId !== undefined && current.runId !== runId) ||
        current.status !== "recommended"
      )
        return;
      current.status = result.status;
      setOutcome(
        (previous) =>
          previous && {
            ...previous,
            hasOpened:
              previous?.hasOpened === true || lastExit.status === "opened",
            attemptId,
            request: current.session.submission.request,
            result,
            shouldFocus: result.status !== "recommended",
            lastExit,
          },
      );
    },
    reconsult() {
      const current = active.current;
      if (
        current?.status !== "over-budget" &&
        current?.status !== "unavailable" &&
        current?.status !== "recommended"
      )
        return;
      newAttempt(current.session.submission.request);
    },
    recover() {
      const current = active.current;
      if (current?.status !== "error") return;
      if (guidedSessionExpired(current.session, Date.now())) {
        expireGuidedSession(history.current, current.session);
        reset();
        setExpired(true);
        return;
      }
      run(current.session, current.restoring);
    },
    clear() {
      const current = active.current;
      reset();
      if (current) {
        forgetGuidedSession(history.current, current.session);
        if (current.status === "recommended" || current.session.selection) {
          undo.current = current.session;
          setCanUndo(true);
        }
      }
      writeGuidedEntry("replaceState");
    },
    undoClear() {
      const session = undo.current;
      if (!session) return;
      undo.current = undefined;
      setCanUndo(false);
      onNavigate(session.submission.request);
      const entryKey =
        writeGuidedEntry("replaceState", session.submission) ??
        session.entryKey;
      if (guidedSessionExpired(session, Date.now())) {
        expireGuidedSession(history.current, { ...session, entryKey });
        setExpired(true);
        return;
      }
      run({ ...session, entryKey }, true);
    },
    saveSelection(runId: number, selection: GuidedSavedSelection) {
      const current = active.current;
      if (current?.runId !== runId) return;
      current.session = { ...current.session, selection };
      saveGuidedSession(history.current, current.session, Date.now());
    },
    savePosition(position: GuidedPosition) {
      const current = active.current;
      if (!current || current.status === "pending") return;
      current.session = {
        ...current.session,
        position: {
          ...position,
          focus: position.focus ?? current.session.position?.focus,
        },
      };
      saveGuidedSession(history.current, current.session, Date.now());
    },
  };
}

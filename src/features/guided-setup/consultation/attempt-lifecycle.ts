import {
  guidedSessionExpired,
  sameGuidedAnswers,
} from "../session/guided-session";
import type { GuidedConsultationResult } from "../schemas";
import type {
  GuidedDemoContext,
  GuidedPosition,
  GuidedSavedSelection,
  GuidedSession,
} from "../session/guided-session";
import type { GuidedRequest } from "@/features/catalog/schemas";
import type { GuidedAnswers } from "@/features/recommendations/url-answers";

export type AttemptStatus = "pending" | GuidedConsultationResult["status"];
export type NavigationSource = "initial" | "navigate" | "push";

export type ActiveAttempt = {
  runId: number;
  session: GuidedSession;
  restoring: boolean;
  status: AttemptStatus;
};

export type GuidedNavigationEntry = {
  answers: GuidedAnswers;
  session?: GuidedSession;
  expired?: boolean;
};

export type StartDecision =
  | { type: "ignore" }
  | {
      type: "start-new";
      request: GuidedRequest;
      demo?: GuidedDemoContext;
    };

export type RecoveryDecision =
  | { type: "ignore" }
  | { type: "expire"; session: GuidedSession }
  | { type: "retry"; session: GuidedSession; restoring: boolean };

export type ClearDecision = {
  phase: "cleared" | "idle";
  undoSession?: GuidedSession;
  forgetSession?: GuidedSession;
};

export type UndoClearDecision =
  | { type: "ignore" }
  | { type: "expire"; session: GuidedSession }
  | { type: "restore"; session: GuidedSession };

export type NavigationDecision =
  | { type: "ignore" }
  | { type: "reset"; phase: "idle" | "expired"; answers: GuidedAnswers }
  | { type: "restore"; answers: GuidedAnswers; session: GuidedSession };

export type ReconfirmationDecision =
  { type: "ignore" } | { type: "apply"; runId: number };

export type SessionUpdateDecision =
  { type: "ignore" } | { type: "save"; runId: number; session: GuidedSession };

const reconsultableStatuses = new Set<AttemptStatus>([
  "over-budget",
  "unavailable",
  "recommended",
]);

function resolveDemoContext(
  current: ActiveAttempt | null,
  demo?: GuidedDemoContext,
  metricsScope?: string,
) {
  return (
    current?.session.demo ??
    (demo && metricsScope ? { ...demo, scope: metricsScope } : demo)
  );
}

export function decideConfirmation(
  current: ActiveAttempt | null,
  request: GuidedRequest,
  demo?: GuidedDemoContext,
  metricsScope?: string,
): StartDecision {
  const previous = current?.session.submission.request ?? null;
  if (sameGuidedAnswers(previous, request)) return { type: "ignore" };
  return {
    type: "start-new",
    request,
    demo: resolveDemoContext(current, demo, metricsScope),
  };
}

export function decideReconsult(
  current: ActiveAttempt | null,
  demo?: GuidedDemoContext,
  metricsScope?: string,
): StartDecision {
  if (!current || !reconsultableStatuses.has(current.status))
    return { type: "ignore" };
  return {
    type: "start-new",
    request: current.session.submission.request,
    demo: resolveDemoContext(current, demo, metricsScope),
  };
}

export function decideRecovery(
  current: ActiveAttempt | null,
  now: number,
): RecoveryDecision {
  if (current?.status !== "error") return { type: "ignore" };
  if (guidedSessionExpired(current.session, now))
    return { type: "expire", session: current.session };
  return {
    type: "retry",
    session: current.session,
    restoring: current.restoring,
  };
}

export function decideClear(current: ActiveAttempt | null): ClearDecision {
  if (!current) return { phase: "idle" };
  const canUndo =
    current.status === "recommended" || Boolean(current.session.selection);
  return {
    phase: canUndo ? "cleared" : "idle",
    undoSession: canUndo ? current.session : undefined,
    forgetSession: current.session,
  };
}

export function decideUndoClear(
  undoSession: GuidedSession | undefined,
  entryKey: string,
  now: number,
): UndoClearDecision {
  if (!undoSession) return { type: "ignore" };
  const restored = { ...undoSession, entryKey };
  if (guidedSessionExpired(restored, now))
    return { type: "expire", session: restored };
  return { type: "restore", session: restored };
}

function isAlreadyActiveEntry(
  source: NavigationSource,
  session: GuidedSession,
  current: ActiveAttempt | null,
) {
  if (!current) return false;
  if (source === "push" && session.entryKey === current.session.entryKey)
    return true;
  return (
    current.restoring &&
    current.status === "pending" &&
    current.session.submission.attemptId === session.submission.attemptId
  );
}

export function shouldReadEntry(
  source: NavigationSource,
  current: ActiveAttempt | null,
) {
  return source !== "initial" || !current;
}

export function decideNavigation(
  source: NavigationSource,
  entry: GuidedNavigationEntry,
  current: ActiveAttempt | null,
): NavigationDecision {
  if (source === "initial" && !entry.session && !entry.expired)
    return { type: "ignore" };
  if (entry.session && isAlreadyActiveEntry(source, entry.session, current))
    return { type: "ignore" };
  if (entry.session)
    return { type: "restore", answers: entry.answers, session: entry.session };
  return {
    type: "reset",
    phase: entry.expired ? "expired" : "idle",
    answers: entry.answers,
  };
}

export function decideReconfirmation(
  current: ActiveAttempt | null,
  attemptId: string,
  runId?: number,
): ReconfirmationDecision {
  if (
    !current ||
    current.session.submission.attemptId !== attemptId ||
    (runId !== undefined && runId !== current.runId)
  )
    return { type: "ignore" };
  return { type: "apply", runId: current.runId };
}

export function decideSaveSelection(
  current: ActiveAttempt | null,
  runId: number,
  selection: GuidedSavedSelection,
): SessionUpdateDecision {
  if (current?.runId !== runId) return { type: "ignore" };
  return { type: "save", runId, session: { ...current.session, selection } };
}

export function decideSavePosition(
  current: ActiveAttempt | null,
  position: GuidedPosition,
): SessionUpdateDecision {
  if (!current || current.status === "pending") return { type: "ignore" };
  const focus = position.focus ?? current.session.position?.focus;
  return {
    type: "save",
    runId: current.runId,
    session: { ...current.session, position: { ...position, focus } },
  };
}

export function decideDisplay(
  current: ActiveAttempt | null,
  runId: number,
  displayed: NonNullable<GuidedSession["displayed"]>,
  now: number,
) {
  if (!current || current.runId !== runId || current.status === "pending")
    return { type: "ignore" } as const;
  if (guidedSessionExpired(current.session, now))
    return { type: "expire", session: current.session } as const;
  return { type: "save", session: { ...current.session, displayed } } as const;
}

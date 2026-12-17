import { useEffect, useEffectEvent, useRef } from "react";
import type { GuidedAnswers } from "../../recommendations/url-answers";
import {
  expireGuidedSession,
  forgetGuidedSession,
  guidedSessionExpired,
  pruneGuidedSessions,
  readGuidedEntry,
  saveGuidedSession,
  writeGuidedEntry,
  type GuidedSession,
} from "./guided-session";
import type { GuidedConsultationResult } from "../schemas";

type NavigationSource = "initial" | "navigate" | "push";
type ActiveAttempt = {
  session: GuidedSession;
  restoring: boolean;
  status: "pending" | GuidedConsultationResult["status"];
};

function alreadyActive(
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

type HistoryOptions = {
  active: () => ActiveAttempt | null;
  reset: (phase: "idle" | "expired" | "cleared") => void;
  onNavigate: (answers: GuidedAnswers) => void;
  onRestore: (session: GuidedSession) => void;
};

export function useGuidedHistory({
  active,
  reset,
  onNavigate,
  onRestore,
}: HistoryOptions) {
  const memory = useRef(new Map<string, GuidedSession>());
  const undo = useRef<GuidedSession>(undefined);

  useNavigation((source: NavigationSource) => {
    const current = active();
    if (source === "initial" && current) return;
    const entry = readGuidedEntry(memory.current, Date.now());
    if (source === "initial" && !entry.session && !entry.expired) return;
    if (entry.session && alreadyActive(source, entry.session, current)) return;

    undo.current = undefined;
    reset(entry.expired ? "expired" : "idle");
    onNavigate(entry.answers);
    if (entry.session) onRestore(entry.session);
  });

  function expireIfNeeded(session: GuidedSession) {
    if (!guidedSessionExpired(session, Date.now())) return false;
    expireGuidedSession(memory.current, session);
    reset("expired");
    return true;
  }

  return {
    push(submission: GuidedSession["submission"], startedAt: number) {
      pruneGuidedSessions(memory.current, startedAt);
      undo.current = undefined;
      return writeGuidedEntry("pushState", submission);
    },
    save(session: GuidedSession) {
      saveGuidedSession(memory.current, session, Date.now());
    },
    expireIfNeeded,
    clear() {
      const current = active();
      undo.current =
        current &&
        (current.status === "recommended" || current.session.selection)
          ? current.session
          : undefined;
      reset(undo.current ? "cleared" : "idle");
      if (current) forgetGuidedSession(memory.current, current.session);
      writeGuidedEntry("replaceState");
    },
    undoClear() {
      const session = undo.current;
      if (!session) return;
      undo.current = undefined;
      onNavigate(session.submission.request);
      const entryKey = writeGuidedEntry("replaceState", session.submission);
      const restored = { ...session, entryKey };
      if (!expireIfNeeded(restored)) onRestore(restored);
    },
  };
}

function useNavigation(onEntry: (source: NavigationSource) => void) {
  const hasConnected = useRef(false);
  const restoreEntry = useEffectEvent(onEntry);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const pathname = window.location.pathname;
    queueMicrotask(() => {
      if (signal.aborted) return;
      // O App Router pode reativar o formulário preservado para outra entrada.
      const initial = !hasConnected.current;
      hasConnected.current = true;
      restoreEntry(initial ? "initial" : "navigate");
    });
    function restoreOnRoute(source: "navigate" | "push") {
      if (window.location.pathname === pathname) restoreEntry(source);
    }
    const navigate = () => restoreOnRoute("navigate");
    function showPage(event: PageTransitionEvent) {
      if (event.persisted) navigate();
    }
    function pushed(event: Event) {
      if (Reflect.get(event, "navigationType") !== "push") return;
      queueMicrotask(() => {
        if (!signal.aborted) restoreOnRoute("push");
      });
    }
    const navigation: unknown = Reflect.get(window, "navigation");
    if (navigation instanceof EventTarget)
      navigation.addEventListener("currententrychange", pushed, { signal });
    window.addEventListener("popstate", navigate, { signal });
    window.addEventListener("pageshow", showPage, { signal });
    return () => controller.abort();
  }, []);
}

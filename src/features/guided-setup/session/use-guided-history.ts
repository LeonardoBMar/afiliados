"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { dialogEntry } from "@/lib/dialog-history";
import {
  decideClear,
  decideNavigation,
  decideUndoClear,
  shouldReadEntry,
} from "../consultation/attempt-lifecycle";
import {
  expireGuidedSession,
  forgetGuidedSession,
  pruneGuidedSessions,
  readGuidedEntry,
  saveGuidedSession,
  writeGuidedEntry,
} from "./guided-session";
import type {
  ActiveAttempt,
  NavigationSource,
} from "../consultation/attempt-lifecycle";
import type { GuidedSession } from "./guided-session";
import type { GuidedAnswers } from "@/features/recommendations/url-answers";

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
  const [memory] = useState(() => new Map<string, GuidedSession>());
  const undo = useRef<GuidedSession>(undefined);

  function expire(session: GuidedSession) {
    expireGuidedSession(memory, session);
    reset("expired");
  }

  useNavigation((source: NavigationSource) => {
    const current = active();
    if (!shouldReadEntry(source, current)) return;
    const entry = readGuidedEntry(memory, Date.now());
    const decision = decideNavigation(source, entry, current);
    if (decision.type === "ignore") return;

    undo.current = undefined;
    reset(decision.type === "reset" ? decision.phase : "idle");
    onNavigate(decision.answers);
    if (decision.type === "restore") onRestore(decision.session);
  });

  return {
    push(submission: GuidedSession["submission"], startedAt: number) {
      pruneGuidedSessions(memory, startedAt);
      undo.current = undefined;
      return writeGuidedEntry("pushState", submission);
    },
    save(session: GuidedSession) {
      saveGuidedSession(memory, session, Date.now());
    },
    expire,
    clear() {
      const decision = decideClear(active());
      undo.current = decision.undoSession;
      reset(decision.phase);
      if (decision.forgetSession)
        forgetGuidedSession(memory, decision.forgetSession);
      writeGuidedEntry("replaceState");
    },
    undoClear() {
      const session = undo.current;
      if (!session) return;
      undo.current = undefined;
      onNavigate(session.submission.request);
      const entryKey = writeGuidedEntry("replaceState", session.submission);
      const decision = decideUndoClear(session, entryKey, Date.now());
      if (decision.type === "expire") expire(decision.session);
      else if (decision.type === "restore") onRestore(decision.session);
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
      if (source === "push" && dialogEntry()) return;
      if (window.location.pathname === pathname) restoreEntry(source);
    }
    function navigate() {
      return restoreOnRoute("navigate");
    }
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

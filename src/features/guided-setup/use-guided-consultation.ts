"use client";

import type { ExitOutcome } from "./use-guided-exit";
import { useEffect, useRef, useState } from "react";
import { profileKey, type GuidedRequest } from "@/features/catalog/schemas";
import { connectionFailure } from "./consultation-client";
import {
  matchesBudget,
  guidedConsultationResultSchema,
  guidedRecoveryMs,
  type GuidedConsultationAction,
  type GuidedConsultationResult,
  type GuidedSubmission,
} from "./schemas";

const deadlineMs = 10_000;
type WaitStage = "initial" | "skeleton" | "slow";
type Attempt = {
  submission: GuidedSubmission;
  startedAt: number;
  stop?: () => void;
  status: "pending" | GuidedConsultationResult["status"];
  shouldFocus: boolean;
};
type Outcome = {
  lastExit?: ExitOutcome;
  hasOpened?: boolean;
  attemptId: string;
  request: GuidedRequest;
  result: GuidedConsultationResult;
  shouldFocus: boolean;
};

function invalidResponse(): GuidedConsultationResult {
  return { status: "error", reason: "invalid-response" };
}

async function readResult(
  read: GuidedConsultationAction,
  submission: GuidedSubmission,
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

export function useGuidedConsultation(read: GuidedConsultationAction) {
  const [confirmation, setConfirmation] = useState<{
    request: GuidedRequest;
    stop: () => void;
  } | null>(null);
  const [outcome, setOutcome] = useState<Outcome>();
  const [expired, setExpired] = useState(false);
  const [wait, setWait] = useState<WaitStage>();
  const active = useRef<Attempt>(null);

  // A limpeza da montagem inicial não deve cancelar um envio feito durante a hidratação.
  useEffect(() => confirmation?.stop, [confirmation]);

  function run(submission: GuidedSubmission, startedAt = Date.now()) {
    active.current?.stop?.();
    const current: Attempt = {
      submission,
      startedAt,
      status: "pending",
      shouldFocus: true,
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
      timers.forEach((timer) => clearTimeout(timer));
      controller.abort();
    };

    setConfirmation({ request: submission.request, stop: current.stop });

    function finish(result: GuidedConsultationResult) {
      if (controller.signal.aborted) return;
      current.status = result.status;
      current.stop?.();
      const focus = document.activeElement;
      setWait(undefined);
      setOutcome({
        attemptId: submission.attemptId,
        request: submission.request,
        result,
        shouldFocus:
          current.shouldFocus &&
          (focus === initialFocus || focus === document.body),
      });
    }

    async function consult() {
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

    void consult();
  }

  return {
    confirmed: confirmation?.request ?? null,
    expired,
    outcome,
    wait,
    preserveEditingFocus() {
      if (active.current) active.current.shouldFocus = false;
    },
    confirm(request: GuidedRequest) {
      const previous = active.current?.submission.request;
      if (
        previous &&
        profileKey(previous) === profileKey(request) &&
        previous.budgetCents === request.budgetCents
      )
        return;
      run({ attemptId: crypto.randomUUID(), request });
    },
    applyReconfirmation(
      attemptId: string,
      result: GuidedConsultationResult,
      lastExit: ExitOutcome,
    ) {
      const current = active.current;
      if (
        current?.submission.attemptId !== attemptId ||
        current.status !== "recommended"
      )
        return;
      current.status = result.status;
      setOutcome((previous) => ({
        hasOpened: previous?.hasOpened === true || lastExit.status === "opened",
        attemptId,
        request: current.submission.request,
        result,
        shouldFocus: result.status !== "recommended",
        lastExit,
      }));
    },
    reconsult() {
      const current = active.current;
      if (
        current?.status !== "over-budget" &&
        current?.status !== "unavailable"
      )
        return;
      run({
        attemptId: crypto.randomUUID(),
        request: current.submission.request,
      });
    },
    recover() {
      const current = active.current;
      if (current?.status !== "error") return;
      if (Date.now() - current.startedAt >= guidedRecoveryMs) {
        active.current = null;
        setConfirmation(null);
        setOutcome(undefined);
        setExpired(true);
        return;
      }
      run(current.submission, current.startedAt);
    },
  };
}

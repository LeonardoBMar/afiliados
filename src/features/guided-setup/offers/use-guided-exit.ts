"use client";
import { useLayoutEffect, useRef } from "react";
import { recordMetric } from "../metrics/metrics-client";
import { decideExit } from "./exit-decision";
import { checkedResponse, recheck, selectedConditions } from "./offer-recheck";
import type { GuidedReconfirmationResult } from "../reconfirmation/reconfirmation-schemas";
import type { GuidedConsultationResult, GuidedDemoRead } from "../schemas";
import type { recheckOutcome } from "./offer-recheck";
import type { Configuration } from "./offer-recheck";
import type { OfferChoices } from "./offer-selection";
import type { OfferAction } from "./offer-state";
import type { Dispatch } from "react";

export type ExitOutcome =
  | ReturnType<typeof recheckOutcome>
  | { status: "opened" }
  | { status: "failed"; reason: "popup" | "reconfirmation" };

export type ExitContext = GuidedDemoRead & {
  apply: (
    attemptId: string,
    result: GuidedConsultationResult,
    exit: ExitOutcome,
  ) => void;
};

function applyExit(
  context: ExitContext,
  result: GuidedConsultationResult,
  outcome: ExitOutcome,
) {
  const { scope, submission } = context;
  const { attemptId } = submission;
  if (outcome.status === "opened")
    recordMetric(scope, { type: "exited", attemptId });
  if (outcome.status === "failed")
    recordMetric(scope, { type: "blocked", attemptId, reason: outcome.reason });
  if (outcome.status === "blocked") {
    for (const reason of outcome.reasons)
      recordMetric(scope, { type: "blocked", attemptId, reason });
  }
  context.apply(attemptId, result, outcome);
}

function openDemo(
  approval: Extract<GuidedReconfirmationResult, { status: "approved" }>,
) {
  // Só criamos a aba após aprovação. Sem Referer, opener ou parâmetros da tentativa.
  const tab = window.open("about:blank", "_blank");
  if (!tab) return false;
  tab.opener = null;
  const link = tab.document.createElement("a");
  link.href = new URL(approval.destination, window.location.origin).href;
  link.rel = approval.affiliate
    ? "sponsored noopener noreferrer"
    : "noopener noreferrer";
  link.click();
  return true;
}

type ExitOptions = {
  context?: ExitContext;
  configuration: Configuration;
  choices: OfferChoices;
  disabled: boolean;
  dispatch: Dispatch<OfferAction>;
};

async function checkExit(
  { configuration, choices, dispatch }: ExitOptions,
  context: ExitContext,
  {
    target,
    verifyOnly,
    revisionToken,
  }: { target: string; verifyOnly: boolean; revisionToken: string },
  signal: AbortSignal,
) {
  const { submission, scope, scenario } = context;
  const selection = selectedConditions(configuration, choices);
  const raw = await recheck(
    {
      scope,
      scenario,
      submission,
      revisionToken,
      targetPartId: target,
      ...selection,
    },
    AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
  );
  if (signal.aborted) return;
  const response = checkedResponse(raw, submission);
  const decision = decideExit(response, configuration, choices, {
    target,
    total: selection.confirmedTotalCents,
    verifyOnly,
  });
  if (decision.approval && !openDemo(decision.approval)) {
    dispatch({
      type: "response",
      choices: decision.choices,
      notice: { kind: "failed", target, popupBlocked: true },
    });
    return applyExit(context, response.result, {
      status: "failed",
      reason: "popup",
    });
  }
  if (decision.notice)
    dispatch({
      type: "response",
      notice: decision.notice,
      choices: decision.choices,
    });
  applyExit(context, response.result, decision.outcome);
}

export function useGuidedExit(options: ExitOptions) {
  const { context, configuration, disabled, dispatch } = options;
  const active = useRef<AbortController>(null);
  useLayoutEffect(
    () => () => {
      if (active.current) {
        active.current.abort();
        active.current = null;
        dispatch({ type: "cancel" });
      }
    },
    [disabled, dispatch],
  );
  return async function leave(target: string, verifyOnly = false) {
    const { revisionToken } = configuration;
    if (disabled || active.current || !context || !revisionToken) return;
    const controller = new AbortController();
    active.current = controller;
    dispatch({ type: "check" });
    try {
      await checkExit(
        options,
        context,
        { target, verifyOnly, revisionToken },
        controller.signal,
      );
    } catch {
      if (controller.signal.aborted) return;
      applyExit(
        context,
        { status: "recommended", configuration },
        { status: "failed", reason: "reconfirmation" },
      );
      dispatch({
        type: "response",
        notice: { kind: "failed", target, popupBlocked: false },
      });
    } finally {
      if (active.current === controller) {
        active.current = null;
        dispatch({ type: "cancel" });
      }
    }
  };
}

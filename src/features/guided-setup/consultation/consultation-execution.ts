import { recordMetric } from "../metrics/metrics-client";
import type { Dispatch } from "react";
import { requestGuidedConsultation } from "./consultation-client";
import type { Action } from "./consultation-reducer";
import { startConsultation } from "./consultation-runner";
import type { GuidedSession } from "../session/guided-session";
import type { GuidedConsultationAction, GuidedSubmission } from "../schemas";

export function readerFor(
  session: GuidedSession,
  restoring: boolean,
  consultAction?: GuidedConsultationAction,
) {
  const attemptDemo = session.demo;
  return attemptDemo
    ? (input: GuidedSubmission, signal: AbortSignal) =>
        requestGuidedConsultation(
          attemptDemo.scope,
          attemptDemo.scenario,
          input,
          { signal, restoring },
        )
    : consultAction;
}

export type ExecutionHandle = {
  session: GuidedSession;
  runId: number;
  restoring: boolean;
  shouldFocus: boolean;
  stop?: () => void;
};

export function execute(
  current: ExecutionHandle,
  read: GuidedConsultationAction,
  dispatch: Dispatch<Action>,
  interrupt: () => void,
) {
  const { session, runId, restoring } = current;
  const { submission, demo: attemptDemo } = session;
  const initialFocus = document.activeElement;
  return startConsultation({
    read,
    submission,
    now: () => performance.now(),
    onWait(wait) {
      if (wait !== "initial") dispatch({ type: "waiting", runId, wait });
    },
    onInterrupt() {
      interrupt();
      if (attemptDemo)
        recordMetric(attemptDemo.scope, {
          type: "interrupted",
          attemptId: submission.attemptId,
        });
    },
    onFinish(result) {
      if (attemptDemo)
        recordMetric(attemptDemo.scope, {
          type: "presented",
          attemptId: submission.attemptId,
          result: result.status,
        });
      const focus = document.activeElement;
      dispatch({
        type: "finished",
        outcome: {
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
        },
      });
    },
  });
}

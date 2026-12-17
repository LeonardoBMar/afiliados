import { recordMetric } from "../metrics/metrics-client";
import { requestGuidedConsultation } from "./consultation-client";
import type { Action, AttemptRecord } from "./consultation-reducer";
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

export type ActiveRunner = {
  runId: number;
  shouldFocus: boolean;
  stop?: () => void;
};

type ExecutionCallbacks = {
  send: (action: Action) => void;
  onInterrupt: (runId: number) => void;
};

export function execute(
  attempt: AttemptRecord,
  runner: ActiveRunner,
  read: GuidedConsultationAction,
  { send, onInterrupt }: ExecutionCallbacks,
) {
  const { session, runId, restoring } = attempt;
  const { submission, demo: attemptDemo } = session;
  const initialFocus = document.activeElement;
  return startConsultation({
    read,
    submission,
    now: () => performance.now(),
    onWait(wait) {
      if (wait !== "initial") send({ type: "waiting", runId, wait });
    },
    onInterrupt() {
      onInterrupt(runId);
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
      send({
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
            runner.shouldFocus &&
            (focus === initialFocus || focus === document.body),
        },
      });
    },
  });
}

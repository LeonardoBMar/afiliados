import { recordMetric } from "../metrics/metrics-client";
import { guidedSessionExpired } from "../session/guided-session";
import { requestGuidedConsultation } from "./consultation-client";
import { startConsultation } from "./consultation-runner";
import type {
  GuidedConsultationAction,
  GuidedConsultationResult,
  GuidedSubmission,
} from "../schemas";
import type { GuidedSession } from "../session/guided-session";
import type { Action, AttemptRecord } from "./consultation-reducer";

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
  expire: (session: GuidedSession) => void;
  send: (action: Action) => void;
  onInterrupt: (runId: number) => void;
};

export function execute(
  attempt: AttemptRecord,
  runner: ActiveRunner,
  read: GuidedConsultationAction,
  { send, onInterrupt, expire }: ExecutionCallbacks,
) {
  const { session, runId, restoring } = attempt;
  const { submission, demo: attemptDemo } = session;
  const initialFocus = document.activeElement;
  function expired() {
    return guidedSessionExpired(session, Date.now());
  }
  return startConsultation({
    expired,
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
      if (expired()) return expire(session);
      if (attemptDemo)
        recordMetric(attemptDemo.scope, {
          type: "presented",
          attemptId: submission.attemptId,
          result: result.status,
          ...presentationMetrics(result),
        });
      const focus = document.activeElement;
      send({
        type: "finished",
        outcome: {
          demo: attemptDemo,
          restore: restoring ? { position: session.position } : undefined,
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

function presentationMetrics(result: GuidedConsultationResult) {
  if (result.status !== "recommended") return;
  const { evidence, totalCents } = result.configuration;
  if (!("game" in evidence)) return;
  return {
    band: priceBand(totalCents),
    measured: evidence.benchmark ? (true as const) : undefined,
  };
}
function priceBand(totalCents: number) {
  if (totalCents <= 300_000) return "up-to-3k" as const;
  if (totalCents <= 400_000) return "up-to-4k" as const;
  if (totalCents <= 500_000) return "up-to-5k" as const;
  return "above-5k" as const;
}

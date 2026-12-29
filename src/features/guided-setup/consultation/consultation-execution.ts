import { recordMetric } from "../metrics/metrics-client";
import { priceBand } from "../metrics/metrics-schemas";
import { guidedSessionExpired } from "../session/guided-session";
import { requestGuidedConsultation } from "./consultation-client";
import { presentedResult } from "./consultation-response";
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
      const visible = presentedResult(result, session.displayed);
      if (attemptDemo)
        recordMetric(attemptDemo.scope, {
          type: "presented",
          attemptId: submission.attemptId,
          ...resultMetrics(result, visible),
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

function resultMetrics(
  result: GuidedConsultationResult,
  visible: ReturnType<typeof presentedResult>,
) {
  return {
    result: visible.status,
    displayed: visible === result ? ("parts" as const) : ("desktop" as const),
    outcomes: result.choice
      ? { desktop: result.choice.desktop.status, parts: result.status }
      : undefined,
    comparison:
      result.choice?.comparison && result.choice.preference === "compare"
        ? (true as const)
        : undefined,
    ...presentationMetrics(visible),
  };
}
function presentationMetrics(result: ReturnType<typeof presentedResult>) {
  if (result.status !== "recommended") return;
  if ("desktop" in result)
    return result.desktop.profile.purpose === "study-work"
      ? undefined
      : { band: priceBand(result.desktop.pixCents) };
  const { evidence, totalCents } = result.configuration;
  if (!("game" in evidence)) return;
  return {
    band: priceBand(totalCents),
    measured: evidence.benchmark ? (true as const) : undefined,
  };
}

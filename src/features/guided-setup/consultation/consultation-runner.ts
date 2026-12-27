import { connectionFailure } from "./consultation-client";
import { validateConsultationResponse } from "./consultation-response";
import type {
  GuidedConsultationAction,
  GuidedConsultationResult,
} from "../schemas";

const deadlineMs = 10_000;
export type WaitStage = "initial" | "skeleton" | "slow";

type Execution = {
  read: GuidedConsultationAction;
  submission: Parameters<GuidedConsultationAction>[0];
  now: () => number;
  expired: () => boolean;
  onWait: (stage: WaitStage) => void;
  onInterrupt: () => void;
  onFinish: (result: GuidedConsultationResult) => void;
};

async function readResult(
  read: GuidedConsultationAction,
  submission: Execution["submission"],
  signal: AbortSignal,
): Promise<GuidedConsultationResult> {
  const { request } = submission;
  let raw: unknown;
  try {
    raw = await read(submission, signal);
  } catch {
    return connectionFailure();
  }

  return validateConsultationResponse(raw, request);
}

export function startConsultation({
  read,
  submission,
  now,
  expired,
  onWait,
  onInterrupt,
  onFinish,
}: Execution) {
  const controller = new AbortController();
  const { signal } = controller;
  const deadline = now() + deadlineMs;
  const timeout: GuidedConsultationResult = {
    status: "error",
    reason: "timeout",
  };

  onWait("initial");
  const timers = [
    setTimeout(() => onWait("skeleton"), 300),
    setTimeout(() => onWait("slow"), 3000),
    setTimeout(() => finish(timeout), deadlineMs),
  ];

  function cleanup() {
    window.removeEventListener("pagehide", stop);
    timers.forEach((timer) => clearTimeout(timer));
    controller.abort();
  }

  function stop() {
    if (signal.aborted) return;
    onInterrupt();
    cleanup();
  }

  function finish(result: GuidedConsultationResult) {
    if (signal.aborted) return;
    cleanup();
    onFinish(result);
  }

  async function consult() {
    let result = await readResult(read, submission, signal);
    if (signal.aborted) return;
    // A repetição compartilha o prazo da primeira leitura.
    if (
      result.status === "error" &&
      result.reason === "service-unavailable" &&
      now() < deadline &&
      !expired()
    ) {
      result = await readResult(read, submission, signal);
    }
    finish(now() >= deadline ? timeout : result);
  }

  window.addEventListener("pagehide", stop);
  void consult();
  return stop;
}

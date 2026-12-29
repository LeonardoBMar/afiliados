import { CatalogReadError } from "@/features/catalog/read";
import { profileKey } from "@/features/catalog/schemas";
import { recommendationSchema } from "@/features/recommendations/schemas";
import { samePurchase } from "@/features/recommendations/url-answers";
import {
  guidedRecoveryMs,
  guidedSubmissionSchema,
  matchesBudget,
} from "../schemas";
import { ExpiringMap } from "./expiring-map";
import type {
  GuidedChoice,
  GuidedPurchaseRequest as GuidedRequest,
  GuidedSubmission,
} from "../schemas";
import type { ModalityError } from "@/features/recommendations/modality-schemas";
import type { Recommendation } from "@/features/recommendations/schemas";

const maxAttempts = 32;

export class GuidedReadError extends Error {
  constructor(
    readonly reason: "rejected" | "service-unavailable",
    message: string,
  ) {
    super(message);
  }
}

export function guidedReadFailureReason(error: unknown) {
  if (error instanceof GuidedReadError) return error.reason;
  if (error instanceof CatalogReadError) return "service-unavailable";
  return "invalid-response";
}

type GuidedQuote = (Recommendation | ModalityError) & {
  revisionToken?: string;
  choice?: GuidedChoice;
};
type PendingRead = {
  controller: AbortController;
  promise: Promise<GuidedQuote>;
  listeners: number;
};

type Attempt = {
  answers: GuidedRequest;
  pending?: PendingRead;
  result?: GuidedQuote;
  current?: GuidedQuote;
  reads: number;
  expiresAt: number;
};

type ReadContext = {
  signal: AbortSignal;
  readNumber: number;
  attemptId: string;
  expiresAt: number;
};

function reusableResult(
  attempt: Attempt,
  request: GuidedRequest,
  restoring: boolean,
) {
  if (
    profileKey(attempt.answers) !== profileKey(request) ||
    attempt.answers.budgetCents !== request.budgetCents ||
    !samePurchase(attempt.answers, request)
  )
    throw new GuidedReadError(
      "rejected",
      "A tentativa pertence a outras respostas.",
    );
  if (!restoring && attempt.result) return attempt.result;
  if (attempt.current?.status === "recommended") return attempt.current;
}

function matchesAnswers(result: GuidedQuote, answers: GuidedRequest) {
  if (result.status === "recommended")
    return (
      profileKey(result.configuration.profile) === profileKey(answers) &&
      result.configuration.totalCents <= answers.budgetCents
    );
  return (
    result.status !== "over-budget" ||
    matchesBudget(result, answers.budgetCents)
  );
}

function waitForRead(
  attempt: Attempt,
  read: PendingRead,
  signal?: AbortSignal,
) {
  read.listeners++;
  return raceWithAbort(read.promise, signal, () => {
    read.listeners--;
    if (read.listeners === 0 && attempt.pending === read) {
      attempt.pending = undefined;
      read.controller.abort();
    }
  });
}

export function createGuidedConsultation(
  query: (request: GuidedRequest, context: ReadContext) => Promise<unknown>,
  clock: () => Date,
  parse: (output: unknown) => GuidedQuote = recommendationSchema.parse,
) {
  // A demonstração mantém confirmações locais com limites de tempo e capacidade.
  const attempts = new ExpiringMap<Attempt>(
    maxAttempts,
    (item) => item.expiresAt,
    (item) => !item.pending,
  );

  function openAttempt(submission: GuidedSubmission, restoring: boolean) {
    const { attemptId, request } = submission;
    const now = clock().getTime();
    attempts.prune(now);
    const existing = attempts.get(attemptId);
    if (restoring && (!existing || existing.expiresAt <= now))
      throw new GuidedReadError("rejected", "Tentativa ausente ou vencida.");
    if (existing) return existing;
    const expiresAt = now + guidedRecoveryMs;
    const attempt: Attempt = { answers: request, expiresAt, reads: 0 };
    if (!attempts.insert(attemptId, attempt))
      throw new GuidedReadError(
        "service-unavailable",
        "Consultas simultâneas demais nesta tela.",
      );

    return attempt;
  }

  return async (input: unknown, signal?: AbortSignal, restoring = false) => {
    signal?.throwIfAborted();
    const submission = guidedSubmissionSchema.parse(input);
    const attempt = openAttempt(submission, restoring);
    const saved = reusableResult(attempt, submission.request, restoring);
    if (saved) return saved;
    const pending =
      attempt.pending ?? startRead(attempt, submission.attemptId, query, parse);
    return waitForRead(attempt, pending, signal);
  };
}
async function raceWithAbort<T>(
  promise: Promise<T>,
  signal: AbortSignal | undefined,
  release: () => void,
) {
  // Libere o último interessado na mesma microtarefa, antes de aceitar uma leitura cancelada.
  try {
    if (!signal) return await promise;
    signal.throwIfAborted();
    const { promise: aborted, reject } = Promise.withResolvers<never>();
    function onAbort() {
      return reject(signal?.reason);
    }
    signal.addEventListener("abort", onAbort, { once: true });
    try {
      return await Promise.race([promise, aborted]);
    } finally {
      signal.removeEventListener("abort", onAbort);
    }
  } finally {
    release();
  }
}

function startRead(
  attempt: Attempt,
  attemptId: string,
  query: Parameters<typeof createGuidedConsultation>[0],
  parse: (output: unknown) => GuidedQuote,
): PendingRead {
  const controller = new AbortController();
  const { signal } = controller;
  const { answers, expiresAt } = attempt;
  const readNumber = ++attempt.reads;
  const context = { signal, readNumber, attemptId, expiresAt };
  const read: PendingRead = {
    controller,
    listeners: 0,
    promise: Promise.resolve()
      .then(() => {
        signal.throwIfAborted();
        return query(answers, context);
      })
      .then((output) => {
        signal.throwIfAborted();
        const recommendation = parse(output);
        if (!matchesAnswers(recommendation, answers))
          throw new Error("Resultado incompatível com as respostas.");
        if (
          recommendation.status === "error" ||
          (answers.preference === "desktop" &&
            recommendation.choice?.desktop.status === "error")
        )
          return recommendation;
        attempt.result ??= recommendation;
        attempt.current = recommendation;
        return recommendation;
      })
      .finally(() => {
        if (attempt.pending === read) attempt.pending = undefined;
      }),
  };
  attempt.pending = read;
  return read;
}

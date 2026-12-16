import { CatalogReadError } from "../catalog/read";
import { profileKey, type GuidedRequest } from "../catalog/schemas";
import {
  recommendationSchema,
  type Recommendation,
} from "../recommendations/schemas";
import {
  matchesBudget,
  guidedRecoveryMs,
  guidedSubmissionSchema,
} from "./schemas";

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
  return error instanceof CatalogReadError
    ? "service-unavailable"
    : "invalid-response";
}

type GuidedQuote = Recommendation & { revisionToken?: string };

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

async function waitForRead(
  attempt: Attempt,
  read: PendingRead,
  signal?: AbortSignal,
) {
  read.listeners++;
  const { promise: aborted, reject } = Promise.withResolvers<never>();
  const onAbort = () => reject(signal?.reason);
  signal?.addEventListener("abort", onAbort, { once: true });
  if (signal?.aborted) onAbort();
  try {
    return await Promise.race([read.promise, aborted]);
  } finally {
    signal?.removeEventListener("abort", onAbort);
    read.listeners--;
    if (read.listeners === 0 && attempt.pending === read) {
      attempt.pending = undefined;
      read.controller.abort();
    }
  }
}

export function createGuidedConsultation(
  query: (request: GuidedRequest, context: ReadContext) => Promise<unknown>,
  clock: () => Date,
  parse: (output: unknown) => GuidedQuote = recommendationSchema.parse,
) {
  // A demonstração mantém confirmações locais com limites de tempo e capacidade.
  const attempts = new Map<string, Attempt>();

  function startRead(attempt: Attempt, attemptId: string): PendingRead {
    const controller = new AbortController();
    const readNumber = ++attempt.reads;
    const read: PendingRead = {
      controller,
      listeners: 0,
      promise: Promise.resolve()
        .then(() => {
          controller.signal.throwIfAborted();
          return query(attempt.answers, {
            signal: controller.signal,
            readNumber,
            attemptId,
            expiresAt: attempt.expiresAt,
          });
        })
        .then((output) => {
          controller.signal.throwIfAborted();
          const recommendation = parse(output);
          if (
            recommendation.status === "recommended" &&
            (profileKey(recommendation.configuration.profile) !==
              profileKey(attempt.answers) ||
              recommendation.configuration.totalCents >
                attempt.answers.budgetCents)
          )
            throw new Error("Resultado incompatível com as respostas.");
          if (
            recommendation.status === "over-budget" &&
            !matchesBudget(recommendation, attempt.answers.budgetCents)
          )
            throw new Error("Resultado incompatível com as respostas.");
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

  return async (input: unknown, signal?: AbortSignal, restoring = false) => {
    signal?.throwIfAborted();
    const { attemptId, request } = guidedSubmissionSchema.parse(input);
    const now = clock().getTime();
    for (const [id, attempt] of attempts)
      if (!attempt.pending && attempt.expiresAt <= now) attempts.delete(id);

    let attempt = attempts.get(attemptId);
    if (restoring && (!attempt || attempt.expiresAt <= now))
      throw new GuidedReadError("rejected", "Tentativa ausente ou vencida.");
    if (attempt) {
      if (
        profileKey(attempt.answers) !== profileKey(request) ||
        attempt.answers.budgetCents !== request.budgetCents
      )
        throw new GuidedReadError(
          "rejected",
          "A tentativa pertence a outras respostas.",
        );
      if (!restoring && attempt.result) return attempt.result;
      if (attempt.current?.status === "recommended") return attempt.current;
    } else {
      if (attempts.size >= maxAttempts) {
        const oldest = Array.from(attempts).find(([, item]) => !item.pending);
        if (!oldest)
          throw new GuidedReadError(
            "service-unavailable",
            "Consultas simultâneas demais nesta tela.",
          );
        attempts.delete(oldest[0]);
      }
      attempt = {
        answers: request,
        expiresAt: now + guidedRecoveryMs,
        reads: 0,
      };
      attempts.set(attemptId, attempt);
    }

    return waitForRead(
      attempt,
      attempt.pending ?? startRead(attempt, attemptId),
      signal,
    );
  };
}

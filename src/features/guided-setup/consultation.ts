import { profileKey, type GuidedRequest } from "../catalog/schemas";
import {
  recommendationSchema,
  type Recommendation,
} from "../recommendations/schemas";
import { guidedSubmissionSchema } from "./schemas";

const retentionMs = 5 * 60 * 1000;
const maxAttempts = 32;

type Attempt = {
  answers: GuidedRequest;
  result?: Promise<Recommendation>;
  expiresAt: number;
};

export function createGuidedConsultation(
  query: (request: GuidedRequest) => Promise<unknown>,
  clock: () => Date,
) {
  // A demonstração retém apenas confirmações recentes no processo local.
  const attempts = new Map<string, Attempt>();

  return async (input: unknown) => {
    const { attemptId, request } = guidedSubmissionSchema.parse(input);
    const now = clock().getTime();
    for (const [id, attempt] of attempts)
      if (attempt.expiresAt <= now) attempts.delete(id);

    let attempt = attempts.get(attemptId);
    if (attempt) {
      if (
        profileKey(attempt.answers) !== profileKey(request) ||
        attempt.answers.budgetCents !== request.budgetCents
      )
        throw new Error("A tentativa pertence a outras respostas.");
      if (attempt.result) return attempt.result;
    } else {
      if (attempts.size >= maxAttempts) {
        const oldest = Array.from(attempts).find(([, item]) =>
          Number.isFinite(item.expiresAt),
        );
        if (!oldest)
          throw new Error("Consultas simultâneas demais nesta tela.");
        attempts.delete(oldest[0]);
      }
      attempt = { answers: request, expiresAt: Infinity };
      attempts.set(attemptId, attempt);
    }

    const current = attempt;
    current.expiresAt = Infinity;
    current.result = Promise.resolve()
      .then(() => query(request))
      .then((output) => {
        const recommendation = recommendationSchema.parse(output);
        if (
          recommendation.status === "recommended" &&
          (profileKey(recommendation.configuration.profile) !==
            profileKey(request) ||
            recommendation.configuration.totalCents > request.budgetCents)
        )
          throw new Error("Resultado incompatível com as respostas.");
        if (
          recommendation.status === "over-budget" &&
          recommendation.minimumCents - request.budgetCents !==
            recommendation.missingCents
        )
          throw new Error("Resultado incompatível com as respostas.");
        return recommendation;
      })
      .then(
        (recommendation) => {
          current.expiresAt = clock().getTime() + retentionMs;
          return recommendation;
        },
        (error: unknown) => {
          current.expiresAt = clock().getTime() + retentionMs;
          current.result = undefined;
          throw error;
        },
      );
    return current.result;
  };
}

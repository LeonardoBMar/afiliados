import "server-only";
import { z } from "zod";
import { readRecommendation } from "@/features/recommendations/queries";
import { recommendationSchema } from "@/features/recommendations/schemas";
import { isDevelopment } from "@/lib/env/server";
import { developmentCatalog } from "@/server/catalog/development-source";
import { presentedTower } from "../reconfirmation/reconfirmation";
import { guidedQuoteStore } from "../reconfirmation/reconfirmation.server";
import {
  guidedDemoScenarioSchema,
  guidedRecoveryMs,
  guidedSubmissionSchema,
} from "../schemas";
import {
  createGuidedConsultation,
  GuidedReadError,
  guidedReadFailureReason,
} from "./consultation";
import { toGuidedConsultationResult } from "./consultation-result";
import { ExpiringMap } from "./expiring-map";
import type { GuidedQuoteStore } from "../reconfirmation/reconfirmation.server";
import type {
  GuidedConsultationResult,
  GuidedDemoScenario,
  GuidedSubmission,
} from "../schemas";
import type { CatalogProvider } from "@/server/catalog/development-source";

const maxSessions = 128;
type Session = {
  consult: ReturnType<typeof createGuidedConsultation>;
  pending: number;
  lastReadAt: number;
};

const guidedQuoteSchema = z.strictObject({
  recommendation: recommendationSchema,
  revisionToken: z.uuidv4().optional(),
});

export function createGuidedConsultationAction(
  source: CatalogProvider,
  quotes: GuidedQuoteStore,
  attemptClock: () => Date,
): (
  scope: string,
  submission: GuidedSubmission,
  scenario?: GuidedDemoScenario,
  options?: { signal?: AbortSignal; restoring?: boolean },
) => Promise<GuidedConsultationResult> {
  const sessions = new ExpiringMap<Session>(
    maxSessions,
    (item) => item.lastReadAt + guidedRecoveryMs,
    (item) => item.pending === 0,
  );

  const scenarioQuery = createScenarioQuery(source, quotes, attemptClock);
  function acquireSession(
    scope: string,
    scenario: GuidedDemoScenario,
    restoring: boolean,
  ) {
    const now = attemptClock().getTime();
    sessions.prune(now);
    // O escopo opaco agrupa chamadas da mesma abertura desta demonstração.
    const key = JSON.stringify([scope, scenario]);
    let session = sessions.get(key);
    if (!session) {
      if (restoring) return { status: "error", reason: "rejected" } as const;
      const consult = scenarioQuery(scope, scenario);
      session = { consult, pending: 0, lastReadAt: now };
      if (!sessions.insert(key, session))
        return { status: "error", reason: "service-unavailable" } as const;
    }
    session.pending++;
    session.lastReadAt = now;
    return session;
  }

  return async function consultGuidedSetup(
    scope,
    submission,
    scenario = "available",
    { signal, restoring = false } = {},
  ) {
    if (!validRequest(scope, scenario, submission))
      return { status: "error", reason: "rejected" } as const;
    const session = acquireSession(scope, scenario, restoring);
    if ("status" in session) return session;
    try {
      const quote = await session.consult(submission, signal, restoring);
      const { revisionToken, ...recommendation } = quote;
      return toGuidedConsultationResult(recommendation, revisionToken);
    } catch (error: unknown) {
      const reason = guidedReadFailureReason(error);
      return { status: "error", reason } as const;
    } finally {
      session.pending--;
    }
  };
}

export const consultGuidedSetup = createGuidedConsultationAction(
  developmentCatalog,
  guidedQuoteStore,
  () => new Date(),
);
function createScenarioQuery(
  source: CatalogProvider,
  quotes: GuidedQuoteStore,
  attemptClock: () => Date,
) {
  return function scenarioQuery(scope: string, scenario: GuidedDemoScenario) {
    return createGuidedConsultation(
      async (request, { readNumber, signal, attemptId, expiresAt }) => {
        const { catalog, recommendation } = await readRecommendation(
          request,
          source({
            journey: "guided",
            stage: "initial",
            scenario,
            readNumber,
            signal,
          }),
        );
        signal.throwIfAborted();
        if (attemptClock().getTime() >= expiresAt)
          throw new GuidedReadError(
            "rejected",
            "O prazo da tentativa terminou.",
          );
        if (recommendation.status !== "recommended") return { recommendation };
        const tower = presentedTower(recommendation.configuration, catalog);
        const binding = { scope, scenario, submission: { request, attemptId } };
        const revisionToken = quotes.remember(binding, tower, expiresAt);
        return { recommendation, revisionToken };
      },
      attemptClock,
      (output) => {
        const quote = guidedQuoteSchema.parse(output);
        return { ...quote.recommendation, revisionToken: quote.revisionToken };
      },
    );
  };
}

function validRequest(
  scope: string,
  scenario: GuidedDemoScenario,
  submission: GuidedSubmission,
) {
  return (
    isDevelopment &&
    Boolean(scope) &&
    guidedDemoScenarioSchema.safeParse(scenario).success &&
    guidedSubmissionSchema.safeParse(submission).success
  );
}

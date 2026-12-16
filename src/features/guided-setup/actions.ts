import "server-only";

import { z } from "zod";
import { isDevelopment } from "@/lib/env/server";
import { recommendationSchema } from "../recommendations/schemas";
import { CatalogReadError } from "../catalog/read";
import { readRecommendation } from "../recommendations/queries";
import {
  developmentCatalog,
  type CatalogProvider,
} from "@/server/catalog/development-source";
import { presentedTower } from "./reconfirmation";
import {
  guidedQuoteStore,
  type createGuidedQuoteStore,
} from "./reconfirmation.server";
import { createGuidedConsultation, GuidedReadError } from "./consultation";
import { toGuidedConsultationResult } from "./consultation-result";
import {
  guidedRecoveryMs,
  guidedDemoScenarioSchema,
  guidedSubmissionSchema,
  type GuidedDemoScenario,
  type GuidedSubmission,
} from "./schemas";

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
  quotes: ReturnType<typeof createGuidedQuoteStore>,
  attemptClock: () => Date,
) {
  const sessions = new Map<string, Session>();

  function scenarioQuery(scope: string, scenario: GuidedDemoScenario) {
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
        return {
          recommendation,
          revisionToken: quotes.remember(
            { scope, scenario, submission: { request, attemptId } },
            presentedTower(recommendation.configuration, catalog),
            expiresAt,
          ),
        };
      },
      attemptClock,
      (output) => {
        const { recommendation, revisionToken } =
          guidedQuoteSchema.parse(output);
        return { ...recommendation, revisionToken };
      },
    );
  }

  return async function consultGuidedSetup(
    scope: string,
    submission: GuidedSubmission,
    scenario: GuidedDemoScenario = "available",
    signal?: AbortSignal,
    restoring = false,
  ) {
    if (!isDevelopment) return { status: "error", reason: "rejected" } as const;

    // O escopo opaco agrupa chamadas da mesma abertura desta demonstração.
    const key = JSON.stringify([scope, scenario]);
    if (
      !scope ||
      !guidedDemoScenarioSchema.safeParse(scenario).success ||
      !guidedSubmissionSchema.safeParse(submission).success
    )
      return { status: "error", reason: "rejected" } as const;
    const now = attemptClock().getTime();
    for (const [id, item] of sessions) {
      if (item.pending === 0 && item.lastReadAt + guidedRecoveryMs <= now)
        sessions.delete(id);
    }

    let session = sessions.get(key);
    if (!session) {
      if (restoring) return { status: "error", reason: "rejected" } as const;
      if (sessions.size >= maxSessions) {
        const idle = Array.from(sessions).find(
          ([, item]) => item.pending === 0,
        );
        if (!idle)
          return { status: "error", reason: "service-unavailable" } as const;
        sessions.delete(idle[0]);
      }
      session = {
        consult: scenarioQuery(scope, scenario),
        pending: 0,
        lastReadAt: now,
      };
      sessions.set(key, session);
    }

    session.pending++;
    session.lastReadAt = now;
    try {
      const { revisionToken, ...recommendation } = await session.consult(
        submission,
        signal,
        restoring,
      );
      return toGuidedConsultationResult(recommendation, revisionToken);
    } catch (error: unknown) {
      return {
        status: "error",
        reason:
          error instanceof GuidedReadError
            ? error.reason
            : error instanceof CatalogReadError
              ? "service-unavailable"
              : "invalid-response",
      } as const;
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

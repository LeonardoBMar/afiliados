import "server-only";
import { z } from "zod";
import { readCatalog } from "@/features/catalog/read";
import { profileRequest } from "@/features/catalog/slices";
import { modalityErrorSchema } from "@/features/recommendations/modality-schemas";
import { recommendationSchema } from "@/features/recommendations/schemas";
import { isDevelopment } from "@/lib/env/server";
import {
  developmentCatalog,
  guidedDesktopCatalog,
} from "@/server/catalog/development-source";
import { evaluateGuidedModalities } from "@/server/catalog/guided-modalities";
import { presentedTower } from "../reconfirmation/reconfirmation";
import { guidedQuoteStore } from "../reconfirmation/reconfirmation.server";
import {
  guidedChoiceSchema,
  guidedDemoScenarioSchema,
  guidedRecoveryMs,
  guidedSubmissionSchema,
  partsRequest,
} from "../schemas";
import {
  createGuidedConsultation,
  GuidedReadError,
  guidedReadFailureReason,
} from "./consultation";
import {
  publicChoice,
  toGuidedConsultationResult,
} from "./consultation-result";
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
  recommendation: z.union([recommendationSchema, modalityErrorSchema]),
  choice: guidedChoiceSchema.optional(),
  revisionToken: z.uuidv4().optional(),
});

type GuidedConsultationAction = (
  scope: string,
  submission: GuidedSubmission,
  scenario?: GuidedDemoScenario,
  options?: { signal?: AbortSignal; restoring?: boolean },
) => Promise<GuidedConsultationResult>;

export function createGuidedConsultationAction(
  source: CatalogProvider,
  quotes: GuidedQuoteStore,
  attemptClock: () => Date,
  readDesktops?: typeof guidedDesktopCatalog,
): GuidedConsultationAction {
  const sessions = new ExpiringMap<Session>(
    maxSessions,
    (item) => item.lastReadAt + guidedRecoveryMs,
    (item) => item.pending === 0,
  );

  const scenarioQuery = createScenarioQuery(
    source,
    quotes,
    attemptClock,
    readDesktops,
  );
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
      return publicQuote(quote);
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
  guidedDesktopCatalog,
);
function createScenarioQuery(
  source: CatalogProvider,
  quotes: GuidedQuoteStore,
  attemptClock: () => Date,
  readDesktops?: typeof guidedDesktopCatalog,
) {
  return function scenarioQuery(scope: string, scenario: GuidedDemoScenario) {
    return createGuidedConsultation(
      async (request, { readNumber, signal, attemptId, expiresAt }) => {
        const { catalog, now } = await readCatalog(
          source({
            journey: "guided",
            stage: "initial",
            scenario,
            readNumber,
            signal,
          }),
          profileRequest(partsRequest(request)),
        );
        signal.throwIfAborted();
        const decision = await evaluateGuidedModalities(
          { catalog, now },
          request,
          scenario === "falha-montado" && readNumber > 1
            ? "available"
            : scenario,
          readDesktops,
        );
        const recommendation = decision.modalities.parts;
        const choice = publicChoice(decision);
        signal.throwIfAborted();
        if (attemptClock().getTime() >= expiresAt)
          throw new GuidedReadError(
            "rejected",
            "O prazo da tentativa terminou.",
          );
        const binding = { scope, scenario, submission: { request, attemptId } };
        if (choice.desktop.status === "recommended" && decision.desktopSnapshot)
          choice.desktop.desktop.revisionToken = quotes.rememberDesktop(
            binding,
            decision.desktopSnapshot,
            expiresAt,
          );
        if (recommendation.status !== "recommended")
          return { recommendation, choice };
        const tower = presentedTower(recommendation.configuration, catalog);
        const revisionToken = quotes.remember(binding, tower, expiresAt);
        return { recommendation, revisionToken, choice };
      },
      attemptClock,
      parseQuote,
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

function publicQuote(quote: Awaited<ReturnType<Session["consult"]>>) {
  const { revisionToken, choice, ...recommendation } = quote;
  const result =
    recommendation.status === "error"
      ? recommendation
      : toGuidedConsultationResult(recommendation, revisionToken);
  return choice ? { ...result, choice } : result;
}

function parseQuote(output: unknown) {
  const quote = guidedQuoteSchema.parse(output);
  return {
    ...quote.recommendation,
    choice: quote.choice,
    revisionToken: quote.revisionToken,
  };
}

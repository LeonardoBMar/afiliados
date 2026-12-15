import "server-only";

import { z } from "zod";
import { setTimeout as delay } from "node:timers/promises";
import { isDevelopment } from "@/lib/env/server";
import { recommendationSchema } from "../recommendations/schemas";
import { evaluateTowers } from "../catalog/availability";
import { catalogSchema } from "../catalog/schemas";
import { recommendFromAvailability } from "../recommendations/queries";
import { presentedTower } from "./reconfirmation";
import { rememberGuidedQuote } from "./reconfirmation.server";
import { createGuidedConsultation, GuidedReadError } from "./consultation";
import { toGuidedConsultationResult } from "./consultation-result";
import {
  guidedRecoveryMs,
  type GuidedDemoScenario,
  type GuidedSubmission,
} from "./schemas";

const maxSessions = 128;
type Session = {
  consult: ReturnType<typeof createGuidedConsultation>;
  pending: number;
  lastReadAt: number;
};
const sessions = new Map<string, Session>();

const guidedQuoteSchema = z.strictObject({
  recommendation: recommendationSchema,
  revisionToken: z.uuidv4().optional(),
});

function scenarioQuery(scope: string, scenario: GuidedDemoScenario) {
  return createGuidedConsultation(
    async (request, { readNumber, signal, attemptId }) => {
      if (
        scenario === "servico-indisponivel" ||
        (scenario === "falha-transitoria" && readNumber === 1) ||
        (scenario === "recuperacao-manual" && readNumber <= 2)
      ) {
        throw new GuidedReadError(
          "service-unavailable",
          "Serviço indisponível na simulação.",
        );
      }
      if (readNumber === 1) {
        if (scenario === "demora") await delay(4000, undefined, { signal });
        if (scenario === "timeout") {
          await delay(10_000, undefined, { signal });
          throw new GuidedReadError(
            "service-unavailable",
            "Tempo excedido na simulação.",
          );
        }
      }
      const { createGuidedDemoCatalog, guidedDemoClock } =
        await import("../../mocks/guided-reconfirmation");
      const catalog = catalogSchema.parse(
        createGuidedDemoCatalog(scenario, "initial"),
      );
      const availability = evaluateTowers(
        catalog,
        request,
        guidedDemoClock(scenario, "initial").getTime(),
      );
      const recommendation = recommendFromAvailability(
        availability,
        request.budgetCents,
      );
      signal.throwIfAborted();
      if (recommendation.status !== "recommended") return { recommendation };
      return {
        recommendation,
        revisionToken: rememberGuidedQuote(
          { scope, scenario, submission: { request, attemptId } },
          presentedTower(recommendation.configuration, catalog),
        ),
      };
    },
    () => new Date(),
    (output) => {
      const { recommendation, revisionToken } = guidedQuoteSchema.parse(output);
      return { ...recommendation, revisionToken };
    },
  );
}

export async function consultGuidedSetup(
  scope: string,
  submission: GuidedSubmission,
  scenario: GuidedDemoScenario = "available",
  signal?: AbortSignal,
  restoring = false,
) {
  if (!isDevelopment) return { status: "error", reason: "rejected" } as const;

  // O escopo opaco agrupa chamadas da mesma abertura desta demonstração.
  const key = JSON.stringify([scope, scenario]);
  const now = Date.now();
  for (const [id, item] of sessions) {
    if (item.pending === 0 && item.lastReadAt + guidedRecoveryMs <= now)
      sessions.delete(id);
  }

  let session = sessions.get(key);
  if (!session) {
    if (sessions.size >= maxSessions) {
      const idle = Array.from(sessions).find(([, item]) => item.pending === 0);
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
        error instanceof GuidedReadError ? error.reason : "invalid-response",
    } as const;
  } finally {
    session.pending--;
  }
}

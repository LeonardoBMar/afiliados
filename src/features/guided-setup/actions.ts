import "server-only";

import { setTimeout as delay } from "node:timers/promises";
import { isDevelopment } from "@/lib/env/server";
import { previewRecommendation } from "@/features/recommendations/preview.server";
import { recommendationPreviewScenarioSchema } from "@/features/recommendations/preview-scenarios";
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

function scenarioQuery(scenario: GuidedDemoScenario) {
  const scenarioForCatalog = recommendationPreviewScenarioSchema
    .catch("available")
    .parse(scenario);

  return createGuidedConsultation(
    async (request, { readNumber, signal }) => {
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
      return previewRecommendation(request, scenarioForCatalog);
    },
    () => new Date(),
  );
}

export async function consultGuidedSetup(
  scope: string,
  submission: GuidedSubmission,
  scenario: GuidedDemoScenario = "available",
  signal?: AbortSignal,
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
      consult: scenarioQuery(scenario),
      pending: 0,
      lastReadAt: now,
    };
    sessions.set(key, session);
  }

  session.pending++;
  session.lastReadAt = now;
  try {
    return toGuidedConsultationResult(
      await session.consult(submission, signal),
    );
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

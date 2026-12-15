import "server-only";
import { isDevelopment } from "@/lib/env/server";
import { previewRecommendation } from "@/features/recommendations/preview.server";
import { createGuidedConsultation } from "./consultation";
import { toGuidedConsultationResult } from "./consultation-result";
import type { GuidedSubmission } from "./schemas";

// A chave privada de cada abertura é capturada pela Server Action, fora do payload do formulário.
const sessions = new Map<
  string,
  { consult: ReturnType<typeof createGuidedConsultation>; pending: number }
>();
const maxSessions = 128;

export async function consultGuidedSetup(
  scope: string,
  submission: GuidedSubmission,
  scenario: "available" | "composicao-detalhada" | "evidencias" = "available",
) {
  if (!isDevelopment) return { status: "error" } as const;
  let session = sessions.get(scope);
  if (!session) {
    if (sessions.size >= maxSessions) {
      const idle = Array.from(sessions).find(
        ([, entry]) => entry.pending === 0,
      );
      if (!idle) return { status: "error" } as const;
      sessions.delete(idle[0]);
    }
    session = {
      consult: createGuidedConsultation(
        (request) => previewRecommendation(request, scenario),
        () => new Date(),
      ),
      pending: 0,
    };
    sessions.set(scope, session);
  }

  session.pending++;
  try {
    return toGuidedConsultationResult(await session.consult(submission));
  } catch {
    return { status: "error" } as const;
  } finally {
    session.pending--;
  }
}

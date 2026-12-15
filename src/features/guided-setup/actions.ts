import "server-only";
import { isDevelopment } from "@/lib/env/server";
import { previewRecommendation } from "@/features/recommendations/preview.server";
import { createGuidedConsultation } from "./consultation";
import {
  guidedConsultationResultSchema,
  type GuidedSubmission,
} from "./schemas";

// A chave privada de cada abertura é capturada pela Server Action, fora do payload do formulário.
const sessions = new Map<string, ReturnType<typeof createGuidedConsultation>>();
const maxSessions = 128;

export async function consultGuidedSetup(
  scope: string,
  submission: GuidedSubmission,
) {
  if (!isDevelopment) return { status: "error" } as const;
  try {
    let consult = sessions.get(scope);
    if (!consult) {
      if (sessions.size >= maxSessions) {
        const oldest = sessions.keys().next();
        if (!oldest.done) sessions.delete(oldest.value);
      }
      consult = createGuidedConsultation(
        previewRecommendation,
        () => new Date(),
      );
      sessions.set(scope, consult);
    }
    return guidedConsultationResultSchema.parse(await consult(submission));
  } catch {
    return { status: "error" } as const;
  }
}

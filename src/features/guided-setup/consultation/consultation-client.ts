import { HttpError, sendRequest } from "@/lib/http";
import type { GuidedDemoScenario, GuidedSubmission } from "../schemas";

export function connectionFailure() {
  return {
    status: "error",
    reason: navigator.onLine ? "service-unavailable" : "offline",
  } as const;
}

export async function requestGuidedConsultation(
  scope: string,
  scenario: GuidedDemoScenario,
  submission: GuidedSubmission,
  { signal, restoring = false }: { signal: AbortSignal; restoring?: boolean },
): Promise<unknown> {
  let response;
  try {
    response = await sendRequest("/api/modo-guiado/consulta", {
      body: {
        scope,
        scenario,
        submission,
        ...(restoring && { restoring: true }),
      },
      signal,
    });
  } catch (error) {
    if (!(error instanceof HttpError)) return connectionFailure();
    if ([502, 503, 504].includes(error.status))
      return { status: "error", reason: "service-unavailable" };
    return { status: "error", reason: "rejected" };
  }

  try {
    const payload: unknown = await response.json();
    return payload;
  } catch {
    return { status: "error", reason: "invalid-response" };
  }
}

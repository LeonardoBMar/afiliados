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
    response = await fetch("/api/modo-guiado/consulta", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scope,
        scenario,
        submission,
        ...(restoring && { restoring: true }),
      }),
      signal,
    });
  } catch {
    return connectionFailure();
  }

  if ([502, 503, 504].includes(response.status))
    return { status: "error", reason: "service-unavailable" };
  if (!response.ok) return { status: "error", reason: "rejected" };

  try {
    const payload: unknown = await response.json();
    return payload;
  } catch {
    return { status: "error", reason: "invalid-response" };
  }
}

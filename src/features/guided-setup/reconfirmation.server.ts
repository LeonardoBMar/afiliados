import "server-only";

import { randomUUID } from "node:crypto";
import { isDevelopment } from "@/lib/env/server";
import { recommendationSchema } from "../recommendations/schemas";
import { profileKey } from "../catalog/schemas";
import { GuidedReadError } from "./consultation";
import { toGuidedConsultationResult } from "./consultation-result";
import {
  createGuidedReconfirmationQuery,
  type presentedTower,
} from "./reconfirmation";
import {
  guidedDemoExitDestination,
  guidedReconfirmationResultSchema,
  type GuidedReconfirmationInput,
  type GuidedReconfirmationResult,
} from "./reconfirmation-schemas";
import {
  guidedRecoveryMs,
  type GuidedDemoScenario,
  type GuidedSubmission,
} from "./schemas";

type QuoteBinding = {
  scope: string;
  scenario: GuidedDemoScenario;
  submission: GuidedSubmission;
};

type Snapshot = {
  key: string;
  tower: ReturnType<typeof presentedTower>;
  expiresAt: number;
};

// Os dois Route Handlers de desenvolvimento podem ser carregados em módulos separados.
const runtime = globalThis as typeof globalThis & {
  guidedDemoSnapshots?: Map<string, Snapshot>;
};
const snapshots = (runtime.guidedDemoSnapshots ??= new Map());
const maxSnapshots = 4096;

function quoteKey({ scope, scenario, submission }: QuoteBinding) {
  const { attemptId, request } = submission;
  return JSON.stringify([
    scope,
    scenario,
    attemptId,
    profileKey(request),
    request.budgetCents,
  ]);
}

export function rememberGuidedQuote(
  binding: QuoteBinding,
  tower: Snapshot["tower"],
  expiresAt = Date.now() + guidedRecoveryMs,
) {
  const now = Date.now();
  for (const [token, snapshot] of snapshots)
    if (snapshot.expiresAt <= now) snapshots.delete(token);
  const oldest = snapshots.keys().next();
  if (snapshots.size >= maxSnapshots && !oldest.done)
    snapshots.delete(oldest.value);
  const token = randomUUID();
  snapshots.set(token, { key: quoteKey(binding), tower, expiresAt });
  return token;
}

export async function reconfirmGuidedSetup(
  input: GuidedReconfirmationInput,
  signal: AbortSignal,
): Promise<GuidedReconfirmationResult> {
  const previous = snapshots.get(input.revisionToken);
  if (
    !isDevelopment ||
    !previous ||
    previous.key !== quoteKey(input) ||
    previous.expiresAt <= Date.now()
  )
    return { status: "error", reason: "rejected" };
  const { scenario, submission, targetPartId, confirmedTotalCents, choices } =
    input;
  if (scenario === "reconfirmation-failure")
    return { status: "error", reason: "service-unavailable" };

  try {
    const { createGuidedDemoCatalog, guidedDemoClock } =
      await import("../../mocks/guided-reconfirmation");
    const reconfirm = createGuidedReconfirmationQuery(
      async () => createGuidedDemoCatalog(scenario, "exit"),
      () => guidedDemoClock(scenario, "exit"),
    );
    signal.throwIfAborted();
    const outcome = await reconfirm(
      submission.request,
      { targetPartId, confirmedTotalCents, choices },
      previous.tower,
    );
    signal.throwIfAborted();
    const revisionToken = outcome.snapshot
      ? rememberGuidedQuote(input, outcome.snapshot, previous.expiresAt)
      : undefined;
    const result = toGuidedConsultationResult(
      recommendationSchema.parse(outcome.recommendation),
      revisionToken,
    );
    if (outcome.status === "approved")
      return guidedReconfirmationResultSchema.parse({
        status: outcome.status,
        destination: guidedDemoExitDestination,
        affiliate: outcome.affiliate,
        result,
      });
    return guidedReconfirmationResultSchema.parse({
      status: outcome.status,
      reason: outcome.reason,
      result,
      ...("changes" in outcome && { changes: outcome.changes }),
    });
  } catch (error: unknown) {
    return {
      status: "error",
      reason:
        error instanceof GuidedReadError ? error.reason : "invalid-response",
    };
  }
}

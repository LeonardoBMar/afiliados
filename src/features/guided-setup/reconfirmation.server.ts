import "server-only";

import { randomUUID } from "node:crypto";
import { CatalogReadError } from "../catalog/read";
import {
  developmentCatalog,
  type CatalogProvider,
} from "@/server/catalog/development-source";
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
  guidedReconfirmationInputSchema,
  type GuidedReconfirmationResult,
} from "./reconfirmation-schemas";
import { guidedRecoveryMs, type GuidedDemoRead } from "./schemas";

type Snapshot = {
  key: string;
  tower: ReturnType<typeof presentedTower>;
  expiresAt: number;
};

// Os dois Route Handlers de desenvolvimento podem ser carregados em módulos separados.
const runtime = globalThis as typeof globalThis & {
  guidedDemoSnapshots?: Map<string, Snapshot>;
};
const maxSnapshots = 4096;

function quoteKey({ scope, scenario, submission }: GuidedDemoRead) {
  const { attemptId, request } = submission;
  return JSON.stringify([
    scope,
    scenario,
    attemptId,
    profileKey(request),
    request.budgetCents,
  ]);
}

export function createGuidedQuoteStore(
  clock: () => Date,
  snapshots = new Map<string, Snapshot>(),
) {
  return {
    remember(
      binding: GuidedDemoRead,
      tower: Snapshot["tower"],
      expiresAt?: number,
    ) {
      const now = clock().getTime();
      for (const [token, snapshot] of snapshots)
        if (snapshot.expiresAt <= now) snapshots.delete(token);
      const oldest = snapshots.keys().next();
      if (snapshots.size >= maxSnapshots && !oldest.done)
        snapshots.delete(oldest.value);
      const token = randomUUID();
      snapshots.set(token, {
        key: quoteKey(binding),
        tower,
        expiresAt: expiresAt ?? now + guidedRecoveryMs,
      });
      return token;
    },
    recover(binding: GuidedDemoRead, token: string) {
      const snapshot = snapshots.get(token);
      if (
        snapshot?.key === quoteKey(binding) &&
        snapshot.expiresAt > clock().getTime()
      )
        return snapshot;
      return undefined;
    },
  };
}

export const guidedQuoteStore = createGuidedQuoteStore(
  () => new Date(),
  (runtime.guidedDemoSnapshots ??= new Map()),
);

export function createGuidedReconfirmationAction(
  source: CatalogProvider,
  quoteStore: ReturnType<typeof createGuidedQuoteStore>,
) {
  return async function reconfirmGuidedSetup(
    raw: unknown,
    signal: AbortSignal,
  ): Promise<GuidedReconfirmationResult> {
    if (!isDevelopment) return { status: "error", reason: "rejected" };
    const parsed = guidedReconfirmationInputSchema.safeParse(raw);
    if (!parsed.success) return { status: "error", reason: "rejected" };
    const input = parsed.data;
    const previous = quoteStore.recover(input, input.revisionToken);
    if (!previous) return { status: "error", reason: "rejected" };
    const { scenario, submission, targetPartId, confirmedTotalCents, choices } =
      input;

    try {
      signal.throwIfAborted();
      const { load, clock } = source({
        journey: "guided",
        scenario,
        stage: "exit",
      });
      const reconfirm = createGuidedReconfirmationQuery(load, clock);
      const outcome = await reconfirm(
        submission.request,
        { targetPartId, confirmedTotalCents, choices },
        previous.tower,
      );
      signal.throwIfAborted();
      if (!quoteStore.recover(input, input.revisionToken))
        return { status: "error", reason: "rejected" };
      const revisionToken = outcome.snapshot
        ? quoteStore.remember(input, outcome.snapshot, previous.expiresAt)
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
          error instanceof GuidedReadError
            ? error.reason
            : error instanceof CatalogReadError
              ? "service-unavailable"
              : "invalid-response",
      };
    }
  };
}

export const reconfirmGuidedSetup = createGuidedReconfirmationAction(
  developmentCatalog,
  guidedQuoteStore,
);

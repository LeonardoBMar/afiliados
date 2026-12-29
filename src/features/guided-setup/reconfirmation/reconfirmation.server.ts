import "server-only";
import { randomUUID } from "node:crypto";
import { profileKey } from "@/features/catalog/schemas";
import { recommendationSchema } from "@/features/recommendations/schemas";
import { isDevelopment } from "@/lib/env/server";
import { developmentCatalog } from "@/server/catalog/development-source";
import { guidedReadFailureReason } from "../consultation/consultation";
import { toGuidedConsultationResult } from "../consultation/consultation-result";
import { ExpiringMap } from "../consultation/expiring-map";
import { guidedRecoveryMs, partsRequest } from "../schemas";
import { createGuidedReconfirmationQuery } from "./reconfirmation";
import {
  guidedDemoExitDestination,
  guidedReconfirmationInputSchema,
  guidedReconfirmationResultSchema,
} from "./reconfirmation-schemas";
import type { GuidedDemoRead } from "../schemas";
import type { presentedTower } from "./reconfirmation";
import type { GuidedReconfirmationResult } from "./reconfirmation-schemas";
import type { DesktopExitSnapshot } from "@/features/catalog/desktop-exit";
import type { CatalogProvider } from "@/server/catalog/development-source";

type Snapshot = {
  key: string;
  expiresAt: number;
} & (
  | { tower: ReturnType<typeof presentedTower> }
  | { desktop: DesktopExitSnapshot }
);

export type GuidedQuoteStore = {
  remember(
    binding: GuidedDemoRead,
    tower: ReturnType<typeof presentedTower>,
    expiresAt?: number,
  ): ReturnType<typeof randomUUID>;
  recover(
    binding: GuidedDemoRead,
    token: string,
  ): Extract<Snapshot, { tower: unknown }> | undefined;
  rememberDesktop(
    binding: GuidedDemoRead,
    desktop: DesktopExitSnapshot,
    expiresAt: number,
  ): string;
  invalidateDesktop(token: string): void;
  recoverDesktop(
    binding: GuidedDemoRead,
    token: string,
  ): DesktopExitSnapshot | undefined;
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
    request.preference ?? "compare",
    request.readyOnly ?? false,
  ]);
}

export function createGuidedQuoteStore(
  clock: () => Date,
  snapshots = new Map<string, Snapshot>(),
): GuidedQuoteStore {
  const entries = new ExpiringMap<Snapshot>(
    maxSnapshots,
    (item) => item.expiresAt,
    undefined,
    snapshots,
  );
  function save(snapshot: Snapshot) {
    entries.prune(clock().getTime());
    const token = randomUUID();
    entries.insert(token, snapshot);
    return token;
  }
  function recover(binding: GuidedDemoRead, token: string) {
    const snapshot = entries.get(token);
    if (
      snapshot?.key === quoteKey(binding) &&
      snapshot.expiresAt > clock().getTime()
    )
      return snapshot;
  }
  return {
    remember(binding, tower, expiresAt = clock().getTime() + guidedRecoveryMs) {
      return save({ key: quoteKey(binding), tower, expiresAt });
    },
    recover(binding, token) {
      const snapshot = recover(binding, token);
      if (snapshot && "tower" in snapshot) return snapshot;
    },
    rememberDesktop(binding, desktop, expiresAt) {
      return save({ key: quoteKey(binding), desktop, expiresAt });
    },
    invalidateDesktop(token) {
      const entry = entries.get(token);
      if (entry && "desktop" in entry) snapshots.delete(token);
    },
    recoverDesktop(binding, token) {
      const snapshot = recover(binding, token);
      if (snapshot && "desktop" in snapshot) return snapshot.desktop;
    },
  };
}

export const guidedQuoteStore = createGuidedQuoteStore(
  () => new Date(),
  (runtime.guidedDemoSnapshots ??= new Map()),
);

export function createGuidedReconfirmationAction(
  source: CatalogProvider,
  quoteStore: GuidedQuoteStore,
): (raw: unknown, signal: AbortSignal) => Promise<GuidedReconfirmationResult> {
  return async function reconfirmGuidedSetup(raw, signal) {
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
        partsRequest(submission.request),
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
        reason: guidedReadFailureReason(error),
      };
    }
  };
}

export const reconfirmGuidedSetup = createGuidedReconfirmationAction(
  developmentCatalog,
  guidedQuoteStore,
);

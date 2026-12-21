"use client";
import { useEffect, useState } from "react";
import { recheck } from "../offers/offer-recheck";
import { restoreOffers } from "../offers/restore-offers";
import type { RestoredOffers } from "../offers/restore-offers";
import type { ExitContext } from "../offers/use-guided-exit";
import type { GuidedConsultationResult } from "../schemas";
import type { GuidedSavedSelection } from "../session/guided-session";
type RecoveryInput = {
  result: GuidedConsultationResult;
  restoring?: boolean;
  exitContext?: ExitContext;
  restoredSelection?: GuidedSavedSelection;
};
type RecoveryState =
  | { status: "pending" | "failed" }
  | { status: "ready"; selection?: RestoredOffers };
export function useOfferRecovery({
  result,
  restoring,
  exitContext: exit,
  restoredSelection: saved,
}: RecoveryInput) {
  // A montagem corresponde a um único envio, inclusive ao voltar pelo histórico.
  const [recovery] = useState(() =>
    restoring && exit && result.status === "recommended"
      ? { exit, config: result.configuration, saved }
      : null,
  );
  const [state, setState] = useState<RecoveryState>(() => ({
    status: recovery ? "pending" : "ready",
  }));
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!recovery) return;
    const controller = new AbortController();
    const { exit, config, saved } = recovery;
    async function load() {
      if (controller.signal.aborted) return;
      try {
        const timeout = AbortSignal.timeout(10_000);
        const signal = AbortSignal.any([controller.signal, timeout]);
        const next = await restoreOffers(exit, config, saved, {
          read: recheck,
          signal,
        });
        if (controller.signal.aborted) return;
        setState({ status: "ready", selection: next.selection });
        exit.apply(exit.submission.attemptId, next.result, next.outcome);
      } catch {
        if (!controller.signal.aborted) setState({ status: "failed" });
      }
    }
    // Evita iniciar duas leituras durante a remontagem de desenvolvimento.
    queueMicrotask(() => {
      void load();
    });
    return () => controller.abort();
  }, [recovery, attempt]);
  function retry() {
    setState({ status: "pending" });
    setAttempt((n) => n + 1);
  }
  return { recovery: Boolean(recovery), state, retry };
}

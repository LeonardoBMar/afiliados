"use client";
import { useState } from "react";
import { changes, feedback } from "@/components/catalog/exit-feedback";
import { offerActivation } from "@/components/catalog/offer-activation";
import { useOfferExit } from "@/components/catalog/use-offer-exit";
import { Button } from "@/components/ui/button";
import { focusNotice } from "@/lib/focus";
import { HttpError, requestJson } from "@/lib/http";
import { recordMetric } from "../metrics/metrics-client";
import { guidedDesktopExitResultSchema } from "../reconfirmation/reconfirmation-schemas";
import type { ExitContext } from "../offers/use-guided-exit";
import type { GuidedDesktopExitResult } from "../reconfirmation/reconfirmation-schemas";
import type { GuidedDesktop } from "../schemas";
type Props = {
  desktop: GuidedDesktop;
  context: ExitContext;
  onReconsult: () => void;
};
type Changed = Extract<GuidedDesktopExitResult, { status: "changed" }>;
type Choice = { modelId: string; offerId: string };
const messages = { idle: "", ...feedback };
export function DesktopExit({ desktop, context, onReconsult }: Props) {
  const [accepted, setAccepted] = useState(false);
  const { state = { status: "idle" } as const, confirm } = useDesktopExit(
    context,
    desktop.revisionToken,
    accepted,
  );
  if (state.status === "changed" || state.status === "unavailable")
    return (
      <div className="grid gap-2">
        <p role="alert" tabIndex={-1} ref={focusNotice}>
          {state.status === "changed"
            ? changeMessage(state.reason)
            : "O conjunto não está mais disponível para esta consulta."}{" "}
          Escolha novamente antes de sair.
        </p>
        <Button onClick={onReconsult}>Consultar novamente</Button>
      </div>
    );
  const pending = state.status === "pending";
  return (
    <div className="grid gap-2">
      {desktop.requiresInternalInstallation && (
        <label className="flex gap-2 text-body-sm">
          <input
            type="checkbox"
            checked={accepted}
            disabled={pending}
            onChange={(event) => setAccepted(event.target.checked)}
          />
          Aceito instalar os componentes indicados.
        </label>
      )}
      <p className="text-body-sm">
        Saída simulada para {desktop.offer.store} em nova aba.{" "}
        {desktop.offer.disclosure}
      </p>
      <Button
        disabled={
          pending ||
          state.status === "opened" ||
          (desktop.requiresInternalInstallation && !accepted)
        }
        {...offerActivation(
          () =>
            void confirm(
              { modelId: desktop.id, offerId: desktop.offer.id },
              false,
            ),
        )}
      >
        {pending ? "Conferindo o conjunto…" : "Comprar PC montado"}
      </Button>
      <p role="status" className="empty:hidden">
        {messages[state.status]}
      </p>
    </div>
  );
}
function changeMessage(reason: Changed["reason"]) {
  if (reason === "variant")
    return "Recomendação suspensa. A configuração do PC mudou.";
  return changes[reason];
}
function diagnostic(state: Changed | { status: string }) {
  if (state.status === "blocked") return "popup";
  if (state.status === "unavailable") return "unavailable";
  if ("reason" in state) {
    const { reason } = state;
    if (reason === "price-increased" || reason === "price-decreased")
      return "price";
    if (reason === "variant" || reason === "conditions") return "offer";
    return reason;
  }
  return "reconfirmation";
}

function useDesktopExit(
  context: Props["context"],
  revisionToken: string | undefined,
  accepted: boolean,
) {
  const { scope, scenario, submission } = context;
  const event = {
    attemptId: submission.attemptId,
    modality: "desktop",
  } as const;
  return useOfferExit<Choice, Changed>(
    async ({ modelId, offerId }, signal) => {
      const body = {
        scope,
        scenario,
        submission,
        desktopId: modelId,
        offerId,
        revisionToken,
        acceptedPartialAssembly: accepted || undefined,
      };
      const result = await requestJson(
        "/api/modo-guiado/reconferencia",
        guidedDesktopExitResultSchema,
        { signal, body },
      ).catch((error: unknown) => {
        if (error instanceof HttpError && error.status === 400)
          return { status: "unavailable" } as const;
        throw error;
      });
      if (result.status === "error") return { status: "failure" };
      if (result.status !== "approved") return result;
      return { ...result, status: "confirmed", modelId, offerId };
    },
    () => recordMetric(scope, { ...event, type: "exited" }),
    (outcome) =>
      recordMetric(scope, {
        ...event,
        type: "blocked",
        reason: diagnostic(outcome),
      }),
  );
}

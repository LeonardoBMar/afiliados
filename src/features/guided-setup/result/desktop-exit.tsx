"use client";
import { useId, useState } from "react";
import { changes, feedback } from "@/components/catalog/exit-feedback";
import { offerActivation } from "@/components/catalog/offer-activation";
import { OfferDisclosure } from "@/components/catalog/offer-disclosure";
import { OfferParties } from "@/components/catalog/offer-parties";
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
  onStop: (message: string) => void;
};
type Changed = Extract<GuidedDesktopExitResult, { status: "changed" }>;
type Choice = { modelId: string; offerId: string };
const messages = { idle: "", ...feedback };
export function DesktopExit({ desktop, context, onStop }: Props) {
  const id = useId();
  const [accepted, setAccepted] = useState(false);
  const { state = { status: "idle" } as const, confirm } = useDesktopExit(
    context,
    desktop,
    accepted,
    onStop,
  );
  if (state.status === "changed" || state.status === "unavailable") return null;
  const pending = state.status === "pending";
  const disabled =
    pending ||
    state.status === "opened" ||
    (desktop.requiresInternalInstallation && !accepted);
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
      <OfferParties id={id} offer={desktop.offer} showDirectSale />
      <div className="text-label-sm text-on-surface-variant">
        <OfferDisclosure id={id} offer={desktop.offer} />
      </div>
      <p id={`${id}-saida`} className="text-body-sm">
        Saída simulada para {desktop.offer.store} em nova aba.
      </p>
      <Button
        aria-describedby={`${id} ${id}-hora ${id}-link ${id}-saida`}
        aria-disabled={disabled}
        {...offerActivation(
          disabled
            ? undefined
            : () =>
                void confirm(
                  { modelId: desktop.id, offerId: desktop.offer.id },
                  false,
                ),
        )}
      >
        {pending ? "Conferindo o conjunto…" : "Comprar PC montado"}
      </Button>
      <ExitStatus status={state.status} />
    </div>
  );
}
function ExitStatus({ status }: { status: keyof typeof messages }) {
  const interrupted = status === "failed" || status === "blocked";
  return (
    <p
      role="status"
      tabIndex={-1}
      ref={interrupted ? focusNotice : undefined}
      className="empty:hidden"
    >
      {messages[status]}
    </p>
  );
}
function changeMessage(reason: Changed["reason"], rationale: string) {
  if (reason === "price-increased" || reason === "price-decreased")
    return `${changes[reason]} Avaliação técnica mantida. ${rationale}`;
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
  desktop: GuidedDesktop,
  accepted: boolean,
  onStop: Props["onStop"],
) {
  const { revisionToken, rationale } = desktop;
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
      if (result.revisionToken !== revisionToken) return { status: "failure" };
      return { ...result, status: "confirmed" };
    },
    () => recordMetric(scope, { ...event, type: "exited" }),
    (outcome) => {
      if (outcome.status === "changed")
        onStop(changeMessage(outcome.reason, rationale));
      if (outcome.status === "unavailable")
        onStop("O conjunto não está mais disponível para esta consulta.");
      recordMetric(scope, {
        ...event,
        type: "blocked",
        reason: diagnostic(outcome),
      });
    },
  );
}

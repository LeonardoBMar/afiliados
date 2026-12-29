"use client";
import { createContext, useContext, useRef } from "react";
import { changes, feedback } from "@/components/catalog/exit-feedback";
import { offerActivation } from "@/components/catalog/offer-activation";
import { Button } from "@/components/ui/button";
import { reviewedScenario } from "@/features/catalog/detail-scenario";
import { focusNotice } from "@/lib/focus";
import { productUrl } from "@/lib/product-navigation";
import { useHydrated } from "@/lib/use-hydrated";
import { useProductExit } from "./use-product-exit";
import type { ReactNode } from "react";

type ExitScopeProps = {
  children: ReactNode;
  modelId: string;
  scenario?: string;
  returnId?: string;
};
type ExitButtonProps = {
  id: string;
  offerId: string;
  store: string;
  seller: string;
  primary: boolean;
  desktop?: boolean;
  acceptedPartialAssembly?: boolean;
};
type ExitWarningProps = { reviewHref: string; message: string };
type ExitControls = ReturnType<typeof useProductExit> & { reviewHref: string };
const ExitContext = createContext<ExitControls | null>(null);
export function ExitScope({
  children,
  modelId,
  scenario,
  returnId,
}: ExitScopeProps) {
  const controls = useProductExit(modelId, scenario);
  const next = reviewedScenario(scenario);
  const reviewHref = `${productUrl(modelId, next, returnId)}#ofertas`;
  return (
    <ExitContext value={{ ...controls, reviewHref }}>
      <div
        className="contents"
        onChangeCapture={controls.cancel}
        onClickCapture={(event) => {
          if (
            event.target instanceof Element &&
            event.target.closest("a,summary")
          )
            controls.cancel();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") controls.cancel();
        }}
      >
        {children}
      </div>
    </ExitContext>
  );
}
export function ExitButton({
  id,
  offerId,
  store,
  seller,
  primary,
  desktop,
  acceptedPartialAssembly,
}: ExitButtonProps) {
  const controls = useContext(ExitContext);
  const hydrated = useHydrated();
  const trigger = useRef<HTMLButtonElement>(null);
  if (!controls) return null;
  const { state, confirm, cancel, reviewHref } = controls;
  const view = buttonState(state, offerId, hydrated, desktop);
  if (view.warning !== undefined)
    return <ExitWarning reviewHref={reviewHref} message={view.warning} />;
  const { message, retry, pending, action } = view;
  const disabled = view.disabled || acceptedPartialAssembly === false;
  return (
    <div className="grid gap-3 pt-2">
      <Button
        ref={trigger}
        tone={primary ? "primary" : "neutral"}
        aria-label={`${action} na ${store} · ${seller}`}
        aria-describedby={`${id} ${id}-hora ${id}-link`}
        aria-disabled={disabled}
        {...offerActivation(
          disabled
            ? undefined
            : () => void confirm(offerId, retry, acceptedPartialAssembly),
        )}
      >
        {action}
      </Button>
      {message && <p role="status">{message}</p>}
      {pending && (
        <Button
          tone="neutral"
          ref={(node) => {
            if (node)
              return () => {
                if (document.activeElement === node)
                  focusNotice(trigger.current);
              };
          }}
          onClick={cancel}
        >
          Cancelar conferência
        </Button>
      )}
    </div>
  );
}

function ExitWarning({ reviewHref, message }: ExitWarningProps) {
  return (
    <div className="grid gap-2 pt-3">
      <p
        role="alert"
        tabIndex={-1}
        ref={focusNotice}
        className="text-on-surface"
      >
        {message} Confira as ofertas atuais e escolha novamente.
      </p>
      <a
        href={reviewHref}
        className="inline-flex min-h-11 items-center text-label-lg text-primary underline"
      >
        Rever ofertas
      </a>
    </div>
  );
}

function buttonState(
  state: ExitControls["state"],
  offerId: string,
  hydrated: boolean,
  desktop?: boolean,
) {
  if (!state)
    return { warning: undefined, ...actionState(undefined, false, hydrated) };
  if (state.status === "changed") {
    if (desktop && state.reason === "variant")
      return { warning: "A revisão, a composição ou a variante do PC mudou." };
    if (state.offerId === offerId) return { warning: changes[state.reason] };
    return { warning: undefined, ...actionState(undefined, false, hydrated) };
  }
  if (state.offerId !== offerId)
    return {
      warning: undefined,
      ...actionState(undefined, state.status === "pending", hydrated),
    };
  if (state.status === "unavailable")
    return { warning: "Oferta indisponível." };
  return {
    warning: undefined,
    ...actionState(state.status, state.status === "pending", hydrated),
  };
}
function actionState(
  status: keyof typeof feedback | undefined,
  busy: boolean,
  hydrated: boolean,
) {
  const retry = status === "failed" || status === "blocked";
  return {
    message: status ? feedback[status] : undefined,
    retry,
    pending: status === "pending",
    disabled: !hydrated || busy || status === "opened",
    action: retry ? "Conferir novamente" : "Simular compra",
  };
}

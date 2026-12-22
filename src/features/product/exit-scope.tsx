"use client";
import { createContext, useContext, useRef } from "react";
import { Button } from "@/components/ui/button";
import { focusAndScroll } from "@/lib/focus";
import { useHydrated } from "@/lib/use-hydrated";
import { reviewedScenario } from "./exit-schema";
import { useProductExit } from "./use-product-exit";
import type { ReactNode } from "react";

type ExitScopeProps = {
  children: ReactNode;
  modelId: string;
  scenario?: string;
};
type ExitButtonProps = {
  id: string;
  offerId: string;
  store: string;
  seller: string;
  primary: boolean;
};
type ExitWarningProps = { reviewHref: string; message: string };
type ExitControls = ReturnType<typeof useProductExit> & { reviewHref: string };
const ExitContext = createContext<ExitControls | null>(null);
const changes = {
  "price-increased": "O preço aumentou.",
  "price-decreased": "O preço diminuiu.",
  seller: "O vendedor mudou.",
  store: "A loja mudou.",
  delivery: "O responsável pela entrega mudou.",
  affiliate: "O vínculo de afiliado mudou.",
  destination: "O destino mudou.",
  variant: "A variante mudou.",
  conditions: "As condições da oferta mudaram.",
};
const feedback = {
  failed: "Não foi possível conferir a oferta. Tente novamente.",
  blocked:
    "O navegador bloqueou a nova aba. Permita a abertura e confira novamente.",
  verified:
    "Oferta conferida. Escolha a compra novamente para abrir a simulação.",
  opened: "Saída simulada aberta em outra aba. Nenhuma compra foi realizada.",
  pending: "Conferindo a oferta…",
};

export function ExitScope({ children, modelId, scenario }: ExitScopeProps) {
  const controls = useProductExit(modelId, scenario);
  const next = reviewedScenario(scenario);
  const reviewHref = `/produto/${encodeURIComponent(modelId)}${next ? `?${new URLSearchParams({ cenario: next })}` : ""}#ofertas`;
  return (
    <ExitContext value={{ ...controls, reviewHref }}>
      <div
        className="contents"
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
}: ExitButtonProps) {
  const controls = useContext(ExitContext);
  const hydrated = useHydrated();
  const trigger = useRef<HTMLButtonElement>(null);
  if (!controls) return null;
  const { state, confirm, cancel, reviewHref } = controls;
  const view = buttonState(state, offerId, hydrated);
  if (view.warning !== undefined)
    return <ExitWarning reviewHref={reviewHref} message={view.warning} />;
  const { message, retry, pending, disabled, action } = view;
  return (
    <div className="grid gap-3 pt-2">
      <Button
        ref={trigger}
        tone={primary ? "primary" : "neutral"}
        aria-label={`${action} na ${store} · ${seller}`}
        aria-describedby={`${id} ${id}-link`}
        aria-disabled={disabled}
        onKeyDown={(event) => {
          if (event.key === "Enter" && event.repeat) event.preventDefault();
        }}
        onClick={(event) => {
          if (!disabled && event.detail <= 1) void confirm(offerId, retry);
        }}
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
                  focusAndScroll(trigger.current, "center");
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
function focusNotice(element: HTMLParagraphElement | null) {
  focusAndScroll(element, "center");
}

function buttonState(
  state: ExitControls["state"],
  offerId: string,
  hydrated: boolean,
) {
  const current = state?.offerId === offerId ? state : undefined;
  if (current?.status === "changed")
    return { warning: changes[current.reason] };
  if (current?.status === "unavailable")
    return { warning: "Oferta indisponível." };
  return {
    warning: undefined,
    ...actionState(current?.status, state?.status === "pending", hydrated),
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

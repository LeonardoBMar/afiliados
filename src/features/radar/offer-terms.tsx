"use client";
import { ExternalLink, Store } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { offerActivation } from "@/components/catalog/offer-activation";
import { OfferDisclosure } from "@/components/catalog/offer-disclosure";
import { OfferParties } from "@/components/catalog/offer-parties";
import { useOfferTransition } from "@/components/catalog/use-offer-transition";
import { Button } from "@/components/ui/button";
import { focusWithinViewport } from "@/lib/focus";
import { formatBrlFromCents } from "@/lib/format-currency";
import { verifyRadarSelection } from "./actions";
import { radarRevalidationSchema } from "./schemas";
import type { RadarScenario } from "./preview-scenarios";
import type { RadarCard } from "./schemas";
const feedback = {
  changed:
    "As condições da oferta mudaram. Confira o valor e escolha novamente.",
  confirmed: "Demonstração concluída. A compra fica desativada neste ambiente.",
  unavailable: "Esta oferta ficou indisponível.",
  error: "Não foi possível conferir a oferta. Tente novamente.",
};
type OfferTermsProps = {
  initial: RadarCard;
  category: string;
  scenario: RadarScenario;
};
export function OfferTerms({ initial, scenario, category }: OfferTermsProps) {
  const [card, setCard] = useState(initial);
  const [status, setStatus] = useState<keyof typeof feedback>();
  const { pending, run } = useOfferTransition();
  const descriptionId = useId();
  const action = useRef<HTMLButtonElement>(null);
  const { offer, model, selection } = card;
  const unavailable = status === "unavailable";
  const blocked = unavailable || status === "confirmed";
  const label =
    status === "changed" ? "Escolher oferta atualizada" : "Ver oferta";

  useLayoutEffect(() => {
    const button = action.current;
    if (status !== "changed" || document.activeElement !== button) return;
    focusWithinViewport(button);
  }, [card, status]);

  function choose() {
    if (pending || blocked) return;
    run(async () => {
      try {
        const result = radarRevalidationSchema.parse(
          await verifyRadarSelection(
            { modelId: model.id, selection },
            scenario,
          ),
        );
        if (result.status === "changed") {
          if (result.card.model.id !== model.id)
            throw new Error("Modelo diferente do solicitado");
          setCard(result.card);
        }
        setStatus(result.status);
      } catch {
        setStatus("error");
      }
    });
  }

  return (
    <div className="flex flex-1 flex-col gap-gutter-md">
      <div className="grid gap-gutter-xs">
        <p className="flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1 text-label-sm text-on-surface-variant">
          {category}
          {!unavailable && card.referenceCents && (
            <span className="rounded-full bg-success-container px-2 py-0.5 text-on-success-container">
              Queda de preço
            </span>
          )}
        </p>
        <h3 className="text-title-lg">{model.name}</h3>
      </div>
      <OfferPrice offer={offer} unavailable={unavailable} />
      <OfferParties offer={offer} id={`${descriptionId}-partes`} />
      <div className="text-body-sm text-on-surface-variant">
        <OfferDisclosure id={descriptionId} offer={offer} />
      </div>
      <div className="grid gap-gutter-xs border-t border-outline-variant pt-gutter-sm">
        <Button
          ref={action}
          tone="neutral"
          {...offerActivation(choose)}
          aria-disabled={pending || blocked}
          aria-label={`${label} de ${model.name} na ${offer.store}`}
          aria-describedby={`${descriptionId}-partes ${descriptionId}-hora ${descriptionId}-link ${descriptionId}`}
          className="w-full scroll-mt-22"
        >
          {pending ? "Conferindo…" : label}
          <ExternalLink size={15} aria-hidden="true" className="shrink-0" />
        </Button>
        <p id={descriptionId} className="text-body-sm text-on-surface-variant">
          Na versão comercial, abre em nova aba.
        </p>
        <div role="status" className="text-body-sm font-medium">
          {status && feedback[status]}
        </div>
      </div>
    </div>
  );
}
function OfferPrice({
  offer,
  unavailable,
}: {
  offer: RadarCard["offer"];
  unavailable: boolean;
}) {
  return (
    <div className="mt-auto grid gap-gutter-xs">
      {!unavailable && (
        <p className="flex flex-wrap items-baseline justify-end gap-x-2 text-right">
          <span className="font-mono text-mono-md font-semibold tabular-nums">
            {formatBrlFromCents(offer.pixCents)}
          </span>
          <span className="text-label-sm text-on-surface-variant">no PIX</span>
        </p>
      )}
      <p className="flex items-center gap-1.5 text-body-sm text-on-surface-variant">
        <Store size={13} aria-hidden="true" className="shrink-0" />{" "}
        {offer.store}
      </p>
    </div>
  );
}

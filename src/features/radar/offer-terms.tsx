"use client";

import { ExternalLink, Store } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { formatBrlFromCents } from "@/lib/format-currency";
import { verifyRadarSelection } from "./actions";
import type { RadarScenario } from "./preview-scenarios";
import type { RadarCard } from "./schemas";

const day = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
});
const time = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  timeStyle: "short",
});
const feedback = {
  changed:
    "As condições da oferta mudaram. Confira o valor e escolha novamente.",
  confirmed: "Demonstração concluída. A compra fica desativada neste ambiente.",
  unavailable: "Esta oferta ficou indisponível.",
  error: "Não foi possível conferir a oferta. Tente novamente.",
};

function OfferPrice({
  offer,
  unavailable,
}: {
  offer: RadarCard["offer"];
  unavailable: boolean;
}) {
  const checked = new Date(offer.checkedAt);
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
      <p className="text-body-sm text-on-surface-variant">
        Conferida{" "}
        <time dateTime={offer.checkedAt}>
          {day.format(checked)} às {time.format(checked)}
        </time>
      </p>
    </div>
  );
}

export function OfferTerms({
  initial,
  scenario,
  category,
}: {
  initial: RadarCard;
  category: string;
  scenario: RadarScenario;
}) {
  const [card, setCard] = useState(initial);
  const [status, setStatus] = useState<keyof typeof feedback>();
  const [pending, startTransition] = useTransition();
  const descriptionId = useId();
  const { offer, model, selection } = card;
  const unavailable = status === "unavailable";
  const blocked = unavailable || status === "confirmed";
  const label =
    status === "changed" ? "Escolher oferta atualizada" : "Ver oferta";

  function choose() {
    if (pending || blocked) return;
    startTransition(async () => {
      try {
        const result = await verifyRadarSelection(
          { modelId: model.id, selection },
          scenario,
        );
        if (result.status === "changed") setCard(result.card);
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
      <div className="grid gap-gutter-xs border-t border-outline-variant pt-gutter-sm">
        <Button
          tone="neutral"
          onClick={choose}
          aria-disabled={pending || blocked}
          aria-label={`${label} de ${model.name} na ${offer.store}`}
          aria-describedby={descriptionId}
          className="w-full"
        >
          {pending ? "Conferindo…" : label}
          <ExternalLink size={15} aria-hidden="true" className="shrink-0" />
        </Button>
        <p id={descriptionId} className="text-body-sm text-on-surface-variant">
          <span className="block min-h-5 font-medium">
            {offer.affiliate && "Link de afiliado"}
          </span>
          Na versão comercial, abre em nova aba.
        </p>
        <div role="status" className="text-body-sm font-medium">
          {status && feedback[status]}
        </div>
      </div>
    </div>
  );
}

"use client";
import { Button } from "@/components/ui/button";
import { formatBrlFromCents } from "@/lib/format-currency";
import type { useOfferHeading, useOffers } from "./use-offers";
const confirmationText = {
  pending: "Confirme o novo total para manter suas escolhas.",
  confirmed: "Escolha confirmada.",
};

type OfferTotalsProps = {
  model: ReturnType<typeof useOffers>;
  totals: ReturnType<typeof useOfferHeading>;
  budgetCents: number;
};
export function OfferTotals({ model, totals, budgetCents }: OfferTotalsProps) {
  const {
    selectedTotal,
    totalCents,

    state: { invalidTotal, confirmation },
  } = model;
  const difference = budgetCents - selectedTotal;
  const tone = difference < 0 ? "text-error-text" : "text-success";
  return (
    <div className="grid gap-gutter-sm rounded-md border border-outline-variant p-gutter-sm sm:p-gutter-md">
      <h3
        {...totals.props}
        className="scroll-mt-28 rounded-control text-title-md [@media(max-height:300px)]:scroll-mt-21"
      >
        Totais da comparação
      </h3>
      <div
        role="status"
        aria-atomic="true"
        aria-relevant="additions"
        aria-labelledby={totals.id}
      >
        {/* Entrega valores e saldo juntos ao leitor de tela em uma única adição. */}
        <div
          key={`${totalCents}:${selectedTotal}:${budgetCents}:${confirmation}`}
          className="grid gap-gutter-xs"
        >
          <dl className="grid gap-gutter-xs text-body-sm">
            <div className="flex flex-wrap justify-between gap-x-gutter-sm">
              <dt>Menor total disponível no PIX</dt>
              <dd className="ml-auto font-mono tabular-nums">
                {formatBrlFromCents(totalCents)}
              </dd>
            </div>
            <div className="flex flex-wrap justify-between gap-x-gutter-sm font-semibold">
              <dt>Total com suas escolhas no PIX</dt>
              <dd className="ml-auto font-mono tabular-nums">
                {formatBrlFromCents(selectedTotal)}
              </dd>
            </div>
          </dl>
          <p className={`text-body-sm ${tone}`}>
            {difference === 0
              ? "Total igual ao seu teto"
              : `${formatBrlFromCents(Math.abs(difference))} ${difference < 0 ? "acima" : "abaixo"} do seu teto`}
          </p>
          {confirmation && (
            <p className="text-body-sm">{confirmationText[confirmation]}</p>
          )}
        </div>
      </div>
      <p className="text-body-sm text-on-surface-variant">
        O orçamento não inclui frete, montagem, sistema operacional ou
        periféricos.
      </p>
      {invalidTotal && (
        <p role="alert" className="text-body-sm text-error-text">
          O total dessa escolha é alto demais. Selecione outra oferta.
        </p>
      )}
      <TotalActions model={model} totals={totals} />
    </div>
  );
}

function TotalActions({
  model,
  totals,
}: {
  model: ReturnType<typeof useOffers>;
  totals: ReturnType<typeof useOfferHeading>;
}) {
  const { review, pending, frozen, selectedTotal, totalCents, dispatch } =
    model;
  function confirm() {
    return totals.updateAndReveal(() => dispatch({ type: "confirm" }));
  }
  function reset() {
    return totals.updateAndReveal(() =>
      dispatch({ type: "reset", items: model.items }),
    );
  }
  return (
    <>
      {" "}
      {review && (
        <Button onClick={confirm} disabled={frozen}>
          Confirmar novas condições
        </Button>
      )}
      {selectedTotal > totalCents && (
        <div className="flex flex-wrap gap-gutter-sm">
          {!review && pending && (
            <Button onClick={confirm} disabled={frozen}>
              Confirmar escolha
            </Button>
          )}
          <Button tone="neutral" onClick={reset} disabled={frozen}>
            Voltar ao menor total
          </Button>
        </div>
      )}
    </>
  );
}

"use client";
import { useId } from "react";
import { flushSync } from "react-dom";
import { OfferParties } from "@/components/catalog/offer-parties";
import { Button } from "@/components/ui/button";
import { formatBrlFromCents } from "@/lib/format-currency";
import { formatBrasiliaDateTime } from "@/lib/format-date";
import { formatPartQuantity } from "../result/guided-parts";
import type { GuidedOffer, GuidedPart } from "./offer-selection";
import type { Ref } from "react";
type PartProps = {
  part: GuidedPart;
  expanded: boolean;
  onExpand: () => void;
  selection: GuidedOffer;
  disabled: boolean;
  noticeId: string;
  onChoose: (offer: GuidedOffer) => void;
  leave?: { ref?: Ref<HTMLButtonElement>; blocked: boolean; run: () => void };
  review: { total: number; onReview: () => void } | undefined;
};
export function PartOffers(props: PartProps) {
  const { part, expanded, disabled, review } = props;
  const titleId = useId();
  const choicesId = useId();
  const quantity = formatPartQuantity(part) ?? "1 unidade";
  const alternatives = part.offers.length - 1;

  return (
    <article
      aria-labelledby={titleId}
      className="grid gap-gutter-sm rounded-md border border-outline-variant bg-surface-container p-gutter-sm sm:p-gutter-md"
    >
      <div>
        <h3 id={titleId} className="text-title-md">
          {part.name}
        </h3>
        <p className="text-body-sm text-on-surface-variant">{quantity}</p>
      </div>
      {alternatives > 0 && (
        <Button
          aria-controls={choicesId}
          aria-describedby={titleId}
          aria-expanded={expanded}
          tone="neutral"
          className="w-fit"
          data-guided-focus={`comparar-${part.id}`}
          onClick={props.onExpand}
        >
          {expanded
            ? "Ocultar outras ofertas"
            : `Ver mais ${alternatives} ${alternatives === 1 ? "oferta" : "ofertas"}`}
        </Button>
      )}
      <StoreChoices {...props} choicesId={choicesId} quantity={quantity} />
      {expanded && review && (
        <Button disabled={disabled} tone="neutral" onClick={review.onReview}>
          Revisar total de {formatBrlFromCents(review.total)}
        </Button>
      )}
    </article>
  );
}
function OfferDetails({ offer, id }: { offer: GuidedOffer; id: string }) {
  return (
    <div className="grid gap-gutter-xs">
      <div className="flex flex-wrap items-baseline justify-between gap-x-gutter-sm">
        <p className="text-title-md">{offer.store}</p>
        <p
          id={`${id}-pix`}
          className="text-right text-body-sm text-on-surface-variant"
        >
          <span className="font-mono text-mono-sm text-on-surface tabular-nums">
            {formatBrlFromCents(offer.pixCents)}
          </span>{" "}
          no PIX
        </p>
      </div>
      <OfferParties offer={offer} id={`${id}-partes`} />
      <p id={`${id}-hora`} className="text-body-sm text-on-surface-variant">
        Conferida{" "}
        <time dateTime={offer.checkedAt}>
          {formatBrasiliaDateTime(offer.checkedAt)}
        </time>{" "}
        (Brasília)
      </p>
      {offer.affiliate && (
        <p id={id} className="text-label-md">
          Link de afiliado
        </p>
      )}
    </div>
  );
}
function StoreChoices(
  props: PartProps & { choicesId: string; quantity: string },
) {
  const { part, expanded, disabled, leave, choicesId, quantity } = props;
  return (
    <fieldset id={choicesId} className="min-w-0">
      <legend className="sr-only">
        Loja para {part.name}, {quantity}
      </legend>
      <div className="grid gap-gutter-sm">
        {part.offers.map((offer, index) => {
          const selected = offer.id === props.selection.id;
          if (!expanded && !selected) return null;
          const detailsId = `${choicesId}-${index}-oferta`;
          const affiliate = offer.affiliate
            ? `${detailsId} ${props.noticeId}`
            : undefined;
          const description = `${detailsId}-pix ${detailsId}-hora ${detailsId}-partes`;
          return (
            <div
              key={offer.id}
              className="grid gap-gutter-xs border-t border-outline-variant pt-gutter-sm"
            >
              <OfferDetails offer={offer} id={detailsId} />
              {expanded && (
                <label className="flex min-h-11 w-fit cursor-pointer scroll-mt-28 scroll-mb-16 items-center gap-gutter-xs rounded-control border border-transparent text-label-md has-disabled:cursor-not-allowed has-disabled:border-outline has-disabled:bg-disabled has-disabled:text-on-disabled">
                  <input
                    type="radio"
                    name={choicesId}
                    data-guided-focus={`loja-${part.id}-${offer.id}`}
                    value={offer.id}
                    checked={selected}
                    disabled={disabled}
                    aria-describedby={
                      affiliate ? `${description} ${affiliate}` : description
                    }
                    className="size-5 shrink-0 scroll-mt-28 accent-on-surface"
                    onChange={(event) =>
                      chooseAndReveal(event.currentTarget, () =>
                        props.onChoose(offer),
                      )
                    }
                  />
                  Escolher {offer.store}
                </label>
              )}
              {selected && (
                <p className="text-label-md text-success">Oferta escolhida</p>
              )}
              {selected && leave && (
                <Button
                  tone="neutral"
                  className="w-fit scroll-mt-28 scroll-mb-16"
                  ref={leave.ref}
                  disabled={leave.blocked}
                  aria-describedby={[`${detailsId}-partes`, affiliate]
                    .filter(Boolean)
                    .join(" ")}
                  data-guided-focus={`saida-${part.id}`}
                  onClick={leave.run}
                >
                  Ir para {offer.store} · nova aba
                </Button>
              )}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
function chooseAndReveal(input: HTMLInputElement, choose: () => void) {
  const label = input.labels?.[0];
  flushSync(choose);
  label?.scrollIntoView?.({ block: "nearest" });
}

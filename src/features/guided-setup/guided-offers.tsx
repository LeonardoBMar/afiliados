import { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { formatBrlFromCents } from "@/lib/format-currency";
import { formatPartQuantity } from "./guided-parts";
import type { GuidedConsultationResult } from "./schemas";

type Configuration = Extract<
  GuidedConsultationResult,
  { status: "recommended" }
>["configuration"];
type Part = Configuration["items"][number];
type Offer = Part["offers"][number];

const checkedAt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "short",
});

function OfferDetails({
  offer,
  disclosureId,
}: {
  offer: Offer;
  disclosureId: string;
}) {
  return (
    <div className="grid gap-gutter-xs">
      <div className="flex flex-wrap items-baseline justify-between gap-x-gutter-sm">
        <p className="text-title-md">{offer.store}</p>
        <p className="text-right text-body-sm text-on-surface-variant">
          <span className="font-mono text-mono-sm text-on-surface tabular-nums">
            {formatBrlFromCents(offer.pixCents)}
          </span>{" "}
          no PIX
        </p>
      </div>
      <p className="text-body-sm text-on-surface-variant">
        Conferida{" "}
        <time dateTime={offer.checkedAt}>
          {checkedAt.format(new Date(offer.checkedAt))}
        </time>{" "}
        (Brasília)
      </p>
      {offer.affiliate && (
        <p id={disclosureId} className="text-label-md">
          Link de afiliado
        </p>
      )}
    </div>
  );
}

function PartOffers({
  part,
  selection,
  disabled,
  noticeId,
  onChoose,
}: {
  part: Part;
  selection: Offer;
  disabled: boolean;
  noticeId: string;
  onChoose: (offer: Offer) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const titleId = useId();
  const choicesId = useId();
  const alternatives = part.offers.length - 1;

  return (
    <article
      aria-labelledby={titleId}
      className="grid gap-gutter-sm rounded-md border border-outline-variant bg-surface-container p-gutter-sm sm:p-gutter-md"
    >
      <div>
        <h4 id={titleId} className="text-title-md">
          {part.name}
        </h4>
        <p className="text-body-sm text-on-surface-variant">
          {formatPartQuantity(part) ?? "1 unidade"}
        </p>
      </div>
      {alternatives > 0 && (
        <Button
          aria-controls={choicesId}
          aria-describedby={titleId}
          aria-expanded={expanded}
          tone="neutral"
          className="w-fit"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded
            ? "Ocultar outras ofertas"
            : alternatives === 1
              ? "Ver mais 1 oferta"
              : `Ver mais ${alternatives} ofertas`}
        </Button>
      )}
      <div id={choicesId} className="grid gap-gutter-sm">
        {part.offers.map((offer, index) => {
          const selected = offer.id === selection.id;
          const disclosureId = `${choicesId}-${index}-afiliado`;
          return (
            <div key={offer.id} hidden={!expanded && !selected}>
              <div className="grid gap-gutter-xs border-t border-outline-variant pt-gutter-sm">
                <OfferDetails offer={offer} disclosureId={disclosureId} />
                {expanded && (
                  <Button
                    tone={selected ? "primary" : "neutral"}
                    aria-pressed={selected}
                    aria-describedby={
                      offer.affiliate
                        ? `${titleId} ${disclosureId} ${noticeId}`
                        : titleId
                    }
                    disabled={disabled}
                    className="w-fit text-left"
                    onClick={() => onChoose(offer)}
                  >
                    Escolher {offer.store}
                  </Button>
                )}
                {selected && (
                  <p className="text-label-md text-success">Oferta escolhida</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </article>
  );
}

export function GuidedOffers({
  configuration,
  budgetCents,
  disabled,
}: {
  configuration: Configuration;
  budgetCents: number;
  disabled: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const [choices, setChoices] = useState<ReadonlyMap<string, Offer>>(
    () => new Map(),
  );
  const [confirmation, setConfirmation] = useState<"pending" | "confirmed">();
  const [invalidTotal, setInvalidTotal] = useState(false);
  const sectionId = useId();
  const headingId = useId();
  const noticeId = useId();
  const totalsId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const totalsHeading = useRef<HTMLHeadingElement>(null);
  const selectedTotal = configuration.items.reduce(
    (total, part) =>
      total + (choices.get(part.id)?.pixCents ?? part.subtotalCents),
    0,
  );
  const difference = budgetCents - selectedTotal;

  function focusAndReveal(element: HTMLHeadingElement | null) {
    element?.focus({ preventScroll: true });
    element?.scrollIntoView?.({ block: "start" });
  }

  function choose(part: Part, offer: Offer) {
    if (disabled || (choices.get(part.id) ?? part.offers[0]).id === offer.id)
      return;
    const previousCents = choices.get(part.id)?.pixCents ?? part.subtotalCents;
    const nextTotal = selectedTotal - previousCents + offer.pixCents;
    if (!Number.isSafeInteger(nextTotal)) {
      setInvalidTotal(true);
      return;
    }
    const aboveMinimum = nextTotal > configuration.totalCents;
    const needsConfirmation = aboveMinimum && nextTotal > selectedTotal;
    flushSync(() => {
      setInvalidTotal(false);
      setChoices(new Map(choices).set(part.id, offer));
      if (needsConfirmation) setConfirmation("pending");
      if (!aboveMinimum) setConfirmation(undefined);
    });
    if (needsConfirmation) focusAndReveal(totalsHeading.current);
  }

  function confirm() {
    if (disabled) return;
    flushSync(() => setConfirmation("confirmed"));
    focusAndReveal(totalsHeading.current);
  }

  function reset() {
    if (disabled) return;
    flushSync(() => {
      setInvalidTotal(false);
      setChoices(new Map());
      setConfirmation(undefined);
    });
    focusAndReveal(totalsHeading.current);
  }

  return (
    <>
      <div>
        <Button
          tone="neutral"
          aria-controls={sectionId}
          aria-expanded={visible}
          onClick={() => {
            flushSync(() => setVisible(true));
            focusAndReveal(heading.current);
          }}
        >
          Ver ofertas das peças
        </Button>
      </div>
      <section id={sectionId} aria-labelledby={headingId} hidden={!visible}>
        {visible && (
          <div className="grid gap-gutter-md border-t border-outline-variant pt-gutter-md wrap-anywhere">
            <h3
              ref={heading}
              id={headingId}
              tabIndex={-1}
              className="scroll-mt-28 rounded-control text-title-lg [@media(max-height:300px)]:scroll-mt-21"
            >
              Ofertas das peças
            </h3>
            <p id={noticeId} className="text-body-sm text-on-surface-variant">
              Podemos receber comissão por compras realizadas através de alguns
              links. Isso não influencia nossa recomendação nem a ordem das
              ofertas.
            </p>
            {disabled && (
              <p className="text-body-sm">
                As ofertas correspondem às respostas confirmadas acima. Atualize
                a recomendação para escolher lojas para as novas respostas.
              </p>
            )}
            <div className="grid gap-gutter-sm rounded-md border border-outline-variant p-gutter-sm sm:p-gutter-md">
              <h4
                id={totalsId}
                ref={totalsHeading}
                tabIndex={-1}
                className="scroll-mt-28 rounded-control text-title-md [@media(max-height:300px)]:scroll-mt-21"
              >
                Totais da comparação
              </h4>
              <div
                role="status"
                aria-atomic="true"
                aria-labelledby={totalsId}
                className="grid gap-gutter-xs"
              >
                <dl className="grid gap-gutter-xs text-body-sm">
                  <div className="flex flex-wrap justify-between gap-x-gutter-sm">
                    <dt>Menor total disponível no PIX</dt>
                    <dd className="ml-auto font-mono tabular-nums">
                      {formatBrlFromCents(configuration.totalCents)}
                    </dd>
                  </div>
                  <div className="flex flex-wrap justify-between gap-x-gutter-sm font-semibold">
                    <dt>Total com suas escolhas no PIX</dt>
                    <dd className="ml-auto font-mono tabular-nums">
                      {formatBrlFromCents(selectedTotal)}
                    </dd>
                  </div>
                </dl>
                <p
                  className={
                    difference < 0
                      ? "text-body-sm text-error-text"
                      : "text-body-sm text-success"
                  }
                >
                  {difference === 0
                    ? "Total igual ao seu teto"
                    : `${formatBrlFromCents(Math.abs(difference))} ${difference < 0 ? "acima" : "abaixo"} do seu teto`}
                </p>
                {confirmation === "pending" && (
                  <p className="text-body-sm">
                    Confirme o novo total para manter suas escolhas.
                  </p>
                )}
                {confirmation === "confirmed" && (
                  <p className="text-body-sm">Escolha confirmada.</p>
                )}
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
              {selectedTotal > configuration.totalCents && (
                <div className="flex flex-wrap gap-gutter-sm">
                  {confirmation === "pending" && (
                    <Button onClick={confirm} disabled={disabled}>
                      Confirmar escolha
                    </Button>
                  )}
                  <Button tone="neutral" onClick={reset} disabled={disabled}>
                    Voltar ao menor total
                  </Button>
                </div>
              )}
            </div>
            <div className="grid gap-gutter-sm">
              {configuration.items.map((part) => (
                <PartOffers
                  key={part.id}
                  part={part}
                  selection={choices.get(part.id) ?? part.offers[0]}
                  noticeId={noticeId}
                  disabled={disabled}
                  onChoose={(offer) => choose(part, offer)}
                />
              ))}
            </div>
          </div>
        )}
      </section>
    </>
  );
}

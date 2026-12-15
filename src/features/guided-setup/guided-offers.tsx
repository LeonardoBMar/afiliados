import type { GuidedSavedSelection } from "./guided-session";
import { saveOffers, type RestoredOffers } from "./restore-offers";
import { useLayoutEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useGuidedExit, type ExitContext } from "./use-guided-exit";
import { Button } from "@/components/ui/button";
import { formatBrlFromCents } from "@/lib/format-currency";
import { formatPartQuantity } from "./guided-parts";
import {
  selectedOffer,
  totalOfChoices,
  chooseOffer,
  cheapestChoices,
  type GuidedPart as Part,
  type GuidedOffer as Offer,
  type OfferChoices,
  type OfferConfirmation,
} from "./offer-selection";
import type { GuidedConsultationResult } from "./schemas";

type Configuration = Extract<
  GuidedConsultationResult,
  { status: "recommended" }
>["configuration"];

const checkedAt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "short",
});

function OfferDetails({
  offer,
  detailsId,
}: {
  offer: Offer;
  detailsId: string;
}) {
  return (
    <div className="grid gap-gutter-xs">
      <div className="flex flex-wrap items-baseline justify-between gap-x-gutter-sm">
        <p className="text-title-md">{offer.store}</p>
        <p
          id={`${detailsId}-pix`}
          className="text-right text-body-sm text-on-surface-variant"
        >
          <span className="font-mono text-mono-sm text-on-surface tabular-nums">
            {formatBrlFromCents(offer.pixCents)}
          </span>{" "}
          no PIX
        </p>
      </div>
      <p
        id={`${detailsId}-hora`}
        className="text-body-sm text-on-surface-variant"
      >
        Conferida{" "}
        <time dateTime={offer.checkedAt}>
          {checkedAt.format(new Date(offer.checkedAt))}
        </time>{" "}
        (Brasília)
      </p>
      {offer.affiliate && (
        <p id={detailsId} className="text-label-md">
          Link de afiliado
        </p>
      )}
    </div>
  );
}

function focusAndReveal(element: HTMLHeadingElement | null) {
  element?.focus({ preventScroll: true });
  element?.scrollIntoView?.({ block: "start" });
}

function restoreExitFocus(button: HTMLButtonElement | null) {
  button?.focus({ preventScroll: true });
  button?.scrollIntoView?.({ block: "nearest" });
}

function PartOffers({
  part,
  expanded,
  onExpand,
  selection,
  disabled,
  noticeId,
  onChoose,
  review,
  leave,
}: {
  part: Part;
  expanded: boolean;
  onExpand: () => void;
  selection: Offer;
  disabled: boolean;
  noticeId: string;
  onChoose: (offer: Offer) => void;
  leave?: { restore: boolean; blocked: boolean; run: () => void };
  review: { total: number; onReview: () => void } | undefined;
}) {
  const titleId = useId();
  const choicesId = useId();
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
          data-guided-focus={"comparar-" + part.id}
          onClick={onExpand}
        >
          {expanded
            ? "Ocultar outras ofertas"
            : alternatives === 1
              ? "Ver mais 1 oferta"
              : `Ver mais ${alternatives} ofertas`}
        </Button>
      )}
      <fieldset id={choicesId} className="min-w-0">
        <legend className="sr-only">
          Loja para {part.name}, {formatPartQuantity(part) ?? "1 unidade"}
        </legend>
        <div className="grid gap-gutter-sm">
          {part.offers.map((offer, index) => {
            const selected = offer.id === selection.id;
            if (!expanded && !selected) return null;
            const detailsId = `${choicesId}-${index}-oferta`;
            const description = `${detailsId}-pix ${detailsId}-hora`;
            return (
              <div
                key={offer.id}
                className="grid gap-gutter-xs border-t border-outline-variant pt-gutter-sm"
              >
                <OfferDetails offer={offer} detailsId={detailsId} />
                {expanded && (
                  <label className="flex min-h-11 w-fit cursor-pointer scroll-mt-28 scroll-mb-16 items-center gap-gutter-xs rounded-control border border-transparent text-label-md has-disabled:cursor-not-allowed has-disabled:border-outline has-disabled:bg-disabled has-disabled:text-on-disabled">
                    <input
                      type="radio"
                      name={choicesId}
                      data-guided-focus={"loja-" + part.id + "-" + offer.id}
                      value={offer.id}
                      checked={selected}
                      disabled={disabled}
                      aria-describedby={
                        offer.affiliate
                          ? `${description} ${detailsId} ${noticeId}`
                          : description
                      }
                      className="size-5 shrink-0 scroll-mt-28 accent-on-surface"
                      onChange={(event) => {
                        const label = event.currentTarget.labels?.[0];
                        flushSync(() => onChoose(offer));
                        label?.scrollIntoView?.({ block: "nearest" });
                      }}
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
                    ref={leave.restore ? restoreExitFocus : undefined}
                    disabled={disabled || leave.blocked}
                    aria-describedby={
                      offer.affiliate ? `${detailsId} ${noticeId}` : undefined
                    }
                    data-guided-focus={"saida-" + part.id}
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
      {expanded && review && (
        <Button disabled={disabled} tone="neutral" onClick={review.onReview}>
          Revisar total de {formatBrlFromCents(review.total)}
        </Button>
      )}
    </article>
  );
}

export function GuidedOffers({
  configuration,
  budgetCents,
  disabled: editing,
  exitContext,
  restored,
  onSaveSelection,
}: {
  configuration: Configuration;
  budgetCents: number;
  exitContext?: ExitContext;
  restored?: RestoredOffers;
  onSaveSelection?: (selection: GuidedSavedSelection) => void;
  disabled: boolean;
}) {
  const [visible, setVisible] = useState(restored?.visible ?? false);
  const [expanded, setExpanded] = useState(restored?.expanded ?? []);
  const [choices, setChoices] = useState<OfferChoices>(
    () => restored?.choices ?? new Map(),
  );
  const [confirmation, setConfirmation] = useState<OfferConfirmation>(
    restored?.confirmation,
  );
  const [invalidTotal, setInvalidTotal] = useState(false);
  const sectionId = useId();
  const headingId = useId();
  const changeId = useId();
  const detailsId = useId();
  const noticeId = useId();
  const totalsId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const totalsHeading = useRef<HTMLHeadingElement>(null);
  const selectedTotal = totalOfChoices(configuration.items, choices);
  const difference = budgetCents - selectedTotal;
  const { leave, notice, checking, clearNotice } = useGuidedExit(
    exitContext,
    configuration,
    choices,
    editing,
    (next) => {
      setChoices(next);
      setConfirmation(undefined);
      setInvalidTotal(false);
    },
    restored?.review,
  );
  const disabled = editing || checking;
  const needsReview = notice?.kind === "review";
  const frozen = disabled || notice?.kind === "failed";

  useLayoutEffect(() => {
    if (!onSaveSelection) return;
    const snapshot = saveOffers(configuration, choices, {
      visible,
      expanded,
      confirmation,
      needsReview,
      pendingReview: needsReview
        ? { title: notice.title, details: notice.details }
        : undefined,
    });
    if (snapshot) onSaveSelection(snapshot);
  }, [
    configuration,
    choices,
    visible,
    expanded,
    confirmation,
    needsReview,
    notice,
    onSaveSelection,
  ]);
  function choose(part: Part, offer: Offer) {
    if (frozen) return;
    const next = chooseOffer(
      configuration.items,
      choices,
      part,
      offer,
      confirmation,
    );
    setInvalidTotal(!next);
    if (!next) return;
    if (notice?.kind === "opened" || notice?.kind === "verified") clearNotice();
    setChoices(next.choices);
    setConfirmation(next.confirmation);
  }

  function confirm() {
    if (frozen) return;
    clearNotice();
    flushSync(() => setConfirmation("confirmed"));
    focusAndReveal(totalsHeading.current);
  }

  function reset() {
    if (frozen) return;
    flushSync(() => {
      setInvalidTotal(false);
      if (!needsReview) clearNotice();
      setChoices(cheapestChoices(configuration.items, choices));
      setConfirmation(undefined);
    });
    focusAndReveal(totalsHeading.current);
  }

  return (
    <>
      <div>
        <Button
          tone="neutral"
          data-guided-focus="ofertas"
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
            <h2
              ref={heading}
              id={headingId}
              tabIndex={-1}
              className="scroll-mt-28 rounded-control text-title-lg [@media(max-height:300px)]:scroll-mt-21"
            >
              Ofertas das peças
            </h2>
            <p id={noticeId} className="text-body-sm text-on-surface-variant">
              Podemos receber comissão por compras realizadas através de alguns
              links. Isso não influencia nossa recomendação nem a ordem das
              ofertas.
            </p>
            {editing && (
              <p className="text-body-sm">
                As ofertas correspondem às respostas confirmadas acima. Atualize
                a recomendação para escolher lojas para as novas respostas.
              </p>
            )}
            {checking && (
              <p role="status">Conferindo as ofertas da torre inteira…</p>
            )}
            {!checking &&
              (notice?.kind === "opened" || notice?.kind === "verified") && (
                <p role="status">
                  {notice.kind === "opened"
                    ? `Saída simulada para ${notice.store} em nova aba.`
                    : "Condições conferidas. Acione a oferta para sair em nova aba."}
                </p>
              )}
            {!checking &&
              notice &&
              (notice.kind === "failed" || notice.kind === "review") && (
                <div
                  key={notice.kind}
                  className="grid gap-gutter-sm rounded-md border border-outline p-gutter-sm"
                >
                  <div
                    role="region"
                    aria-labelledby={changeId}
                    className="grid gap-gutter-xs"
                  >
                    <h3
                      data-guided-change
                      id={changeId}
                      aria-describedby={detailsId}
                      ref={focusAndReveal}
                      tabIndex={-1}
                      className="scroll-mt-28 rounded-control text-title-md [@media(max-height:300px)]:scroll-mt-21"
                    >
                      {needsReview ? notice.title : "Saída interrompida"}
                    </h3>
                    <div id={detailsId} className="grid gap-gutter-xs">
                      {needsReview ? (
                        <>
                          {notice.details.map((detail) => (
                            <p key={detail}>{detail}</p>
                          ))}
                          <p>
                            Confira as peças e as lojas. Confirme sua escolha
                            para liberar uma nova conferência.
                          </p>
                        </>
                      ) : (
                        <p>
                          {notice.popupBlocked
                            ? "Permita a abertura de uma nova aba e confira novamente."
                            : "Não conseguimos conferir a torre. Os preços anteriores são apenas referências. Confira novamente antes de sair."}
                        </p>
                      )}
                    </div>
                  </div>
                  {notice.kind === "failed" && (
                    <Button
                      onClick={() => leave(notice.target, true)}
                      disabled={disabled}
                    >
                      Conferir novamente
                    </Button>
                  )}
                </div>
              )}
            <div className="grid gap-gutter-sm rounded-md border border-outline-variant p-gutter-sm sm:p-gutter-md">
              <h3
                id={totalsId}
                ref={totalsHeading}
                tabIndex={-1}
                className="scroll-mt-28 rounded-control text-title-md [@media(max-height:300px)]:scroll-mt-21"
              >
                Totais da comparação
              </h3>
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
              {needsReview && (
                <Button onClick={confirm} disabled={frozen}>
                  Confirmar novas condições
                </Button>
              )}
              {selectedTotal > configuration.totalCents && (
                <div className="flex flex-wrap gap-gutter-sm">
                  {!needsReview && confirmation === "pending" && (
                    <Button onClick={confirm} disabled={frozen}>
                      Confirmar escolha
                    </Button>
                  )}
                  <Button tone="neutral" onClick={reset} disabled={frozen}>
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
                  expanded={expanded.includes(part.id)}
                  onExpand={() =>
                    setExpanded((list) =>
                      list.includes(part.id)
                        ? list.filter((id) => id !== part.id)
                        : [...list, part.id],
                    )
                  }
                  selection={selectedOffer(part, choices)}
                  noticeId={noticeId}
                  disabled={frozen}
                  leave={
                    exitContext
                      ? {
                          restore:
                            !checking &&
                            (notice?.kind === "opened" ||
                              notice?.kind === "verified") &&
                            notice.target === part.id,
                          blocked:
                            needsReview ||
                            confirmation === "pending" ||
                            !configuration.revisionToken,
                          run: () => leave(part.id),
                        }
                      : undefined
                  }
                  onChoose={(offer) => choose(part, offer)}
                  review={
                    confirmation === "pending" && choices.has(part.id)
                      ? {
                          total: selectedTotal,
                          onReview: () => focusAndReveal(totalsHeading.current),
                        }
                      : undefined
                  }
                />
              ))}
            </div>
          </div>
        )}
      </section>
    </>
  );
}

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

function OfferDetails({ offer }: { offer: Offer }) {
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
        <p id={offer.id + "-afiliado"} className="text-label-md">
          Link de afiliado
        </p>
      )}
    </div>
  );
}

export function GuidedOffers({
  configuration,
}: {
  configuration: Configuration;
}) {
  const [visible, setVisible] = useState(false);
  const sectionId = useId();
  const headingId = useId();
  const noticeId = useId();
  const heading = useRef<HTMLHeadingElement>(null);

  function openOffers() {
    flushSync(() => setVisible(true));
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView?.({ block: "start" });
  }

  return (
    <>
      <div>
        <Button
          tone="neutral"
          aria-controls={sectionId}
          aria-expanded={visible}
          onClick={openOffers}
        >
          Ver ofertas das peças
        </Button>
      </div>
      <section id={sectionId} aria-labelledby={headingId} hidden={!visible}>
        <div className="grid gap-gutter-md wrap-anywhere">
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
          <div className="grid gap-gutter-sm">
            {configuration.items.map((part) => {
              const titleId = sectionId + "-" + part.id;
              const [selected, ...alternatives] = part.offers;
              return (
                <article
                  key={part.id}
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
                  <OfferDetails offer={selected} />
                  {alternatives.length > 0 && (
                    <details>
                      <summary
                        aria-describedby={titleId}
                        className="min-h-11 w-fit cursor-pointer rounded-control py-3 text-label-md text-info hover:underline"
                      >
                        Ver mais {alternatives.length}{" "}
                        {alternatives.length === 1 ? "oferta" : "ofertas"}
                      </summary>
                      <div className="grid gap-gutter-sm">
                        {alternatives.map((offer) => (
                          <div
                            key={offer.id}
                            className="grid gap-gutter-xs border-t border-outline-variant pt-gutter-sm"
                          >
                            <OfferDetails offer={offer} />
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}

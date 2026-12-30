"use client";

import { useState } from "react";
import { OfferDisclosure } from "@/components/catalog/offer-disclosure";
import { OfferParties } from "@/components/catalog/offer-parties";
import { FragmentFocus } from "@/components/fragment-focus";
import { Card } from "@/components/ui/card";
import { fullCategoryLabels } from "@/features/catalog/category-labels";
import { assemblyLabels, systemLabel } from "@/features/catalog/desktop-labels";
import { formatBrlFromCents } from "@/lib/format-currency";
import { ExitButton } from "./exit-scope";
import type { PublishedProduct } from "./dal";
import type { DesktopBundleItem } from "@/features/catalog/desktop-offer-conditions";
import type { ReactNode } from "react";
type Choice = NonNullable<PublishedProduct["desktop"]>["choices"][number];
type DesktopOffersProps = {
  offers: PublishedProduct["offers"];
  choices: Choice[];
  renderActions?: (offerId: string) => ReactNode;
};
type DeliveryProps = {
  choice: Choice;
  offer: PublishedProduct["offers"][number]["offer"];
  id: string;
  accepted: boolean;
  onAcceptanceChange: (accepted: boolean) => void;
};
export function DesktopOffers(props: DesktopOffersProps) {
  const [selection, setSelection] = useState<{
    offerId: string;
    accepted: boolean;
  }>();
  const byOffer = new Map(
    props.choices.map((choice) => [choice.condition.offerId, choice]),
  );
  const options = props.offers.flatMap(({ offer }, index) => {
    const choice = byOffer.get(offer.id);
    return choice ? [{ offer, choice, id: `vendedor-${index}` }] : [];
  });
  const selected =
    options.find(({ offer }) => offer.id === selection?.offerId) ?? options[0];
  return (
    <section aria-labelledby="ofertas">
      <FragmentFocus sectionIds={["ofertas"]} />
      <Card>
        <h2 id="ofertas" tabIndex={-1} className="scroll-mt-28 text-title-md">
          Ofertas
        </h2>
        {selected ? (
          <>
            <fieldset className="grid min-w-0 gap-3">
              <legend className="pb-3 text-label-lg">Comparar ofertas</legend>
              {options.map(({ offer, choice, id }) => {
                return (
                  <div key={offer.id} className="grid gap-1">
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-outline-control p-3 has-checked:border-primary has-checked:bg-surface-container-high has-focus-visible:outline-2 has-focus-visible:outline-primary">
                      <input
                        type="radio"
                        name="oferta-montado"
                        checked={offer.id === selected.offer.id}
                        onChange={() =>
                          setSelection({ offerId: offer.id, accepted: false })
                        }
                        aria-describedby={`${id} ${id}-hora ${id}-link`}
                        className="shrink-0 accent-primary"
                      />
                      <span className="flex min-w-0 grow flex-wrap items-center justify-between gap-2">
                        <span className="grid gap-1 text-label-lg">
                          {offer.store}
                          <span className="text-body-sm">
                            {assemblyLabels[choice.condition.assembly.status]}
                          </span>
                        </span>
                        <span className="font-mono text-mono-md tabular-nums sm:text-mono-lg">
                          {formatBrlFromCents(offer.pixCents)}{" "}
                          <span className="block font-sans text-label-md">
                            no PIX à vista
                          </span>
                        </span>
                      </span>
                    </label>
                    <OfferParties id={id} offer={offer} showDirectSale />
                    <div className="text-label-sm text-on-surface-variant">
                      <OfferDisclosure id={id} offer={offer} />
                    </div>
                  </div>
                );
              })}
            </fieldset>
            <Delivery
              {...selected}
              accepted={
                selection?.offerId === selected.offer.id && selection.accepted
              }
              onAcceptanceChange={(accepted) =>
                setSelection({ offerId: selected.offer.id, accepted })
              }
            />
            {props.renderActions?.(selected.offer.id)}
          </>
        ) : (
          <p className="text-on-surface-variant">Sem oferta disponível</p>
        )}
      </Card>
    </section>
  );
}

function Delivery({
  choice: { condition, readyToUse },
  offer,
  id,
  accepted,
  onAcceptanceChange,
}: DeliveryProps) {
  const { assembly, bundle, operatingSystem } = condition;
  return (
    <>
      <div
        aria-live="polite"
        aria-atomic="true"
        className="grid gap-3 border-t border-outline-variant pt-4 text-body-sm"
      >
        <h3 className="text-label-lg">
          Oferta de {offer.seller} · {formatBrlFromCents(offer.pixCents)}
        </h3>
        {assembly.status === "partial-assembly" && (
          <div className="grid gap-2 rounded-md border border-outline-control bg-surface-container-high p-3">
            <p className="text-label-lg">
              Montagem parcial · Instalação por sua conta
            </p>
            <p id="instalacao-pendente">
              Componentes que você precisa instalar ·{" "}
              {assembly.pendingInstallations
                .map((role) => fullCategoryLabels[role])
                .join(", ")}
              .
            </p>
            {assembly.notes && <p>{assembly.notes}</p>}
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-label-md">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(event) => onAcceptanceChange(event.target.checked)}
                aria-describedby="instalacao-pendente"
                className="size-5 shrink-0 accent-primary"
              />
              Estou ciente de que preciso concluir a instalação
            </label>
          </div>
        )}
        {readyToUse && (
          <p className="w-fit rounded-full bg-success-container px-3 py-1 text-label-md text-on-success-container">
            Pronto para usar
          </p>
        )}
        <p>{systemLabel(operatingSystem)}</p>
        <p>
          Monitor · {describeItem(bundle.monitor)}
          <br />
          Teclado · {describeItem(bundle.keyboard)}
          <br />
          Mouse · {describeItem(bundle.mouse)}
        </p>
        <p>
          Garantia ·{" "}
          {condition.warranty ??
            "Consulte o vendedor para confirmar prazo e cobertura."}
        </p>
        {!condition.confirmed && (
          <p>Condições de entrega sem confirmação do vendedor.</p>
        )}
      </div>
      <ExitButton
        id={id}
        offerId={offer.id}
        store={offer.store}
        seller={offer.seller}
        primary
        desktop
        acceptedPartialAssembly={
          assembly.status === "partial-assembly" ? accepted : undefined
        }
      />
    </>
  );
}

function describeItem(item: DesktopBundleItem) {
  if (item.status === "unknown") return "não confirmado";
  if (item.status === "excluded") return "não incluído";
  return item.description ? `incluído (${item.description})` : "incluído";
}

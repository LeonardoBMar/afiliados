import { ShoppingBag } from "lucide-react";
import { OfferDisclosure } from "@/components/catalog/offer-disclosure";
import { OfferParties } from "@/components/catalog/offer-parties";
import { FragmentFocus } from "@/components/fragment-focus";
import { Card } from "@/components/ui/card";
import { benefitLabel } from "@/features/catalog/benefit-labels";
import { formatBrlFromCents } from "@/lib/format-currency";
import { ExitButton } from "./exit-scope";
import { commercialQuantity } from "./specification-rows";
import type { PublishedProduct } from "./dal";
type OffersProps = {
  product: Pick<PublishedProduct, "model" | "offerGroups" | "searchOffer">;
};
type OfferGroupProps = {
  group: PublishedProduct["offerGroups"][number];
  position: number;
  searchOffer?: string | null;
  quantity: string;
};
type OfferDetailsProps = {
  id: string;
  kind: "primary" | "search" | "store" | "alternative";
  row: PublishedProduct["offers"][number];
  quantity: string;
};

export function Offers({ product }: OffersProps) {
  const { offerGroups, model } = product;
  const quantity = commercialQuantity(model);
  return (
    <section aria-labelledby="ofertas">
      <FragmentFocus sectionIds={["ofertas"]} />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            className="inline-flex scroll-mt-28 items-center gap-2 text-title-md"
            id="ofertas"
            tabIndex={-1}
          >
            <ShoppingBag size={18} aria-hidden="true" />
            Ofertas
          </h2>
          {offerGroups.length > 0 && (
            <span className="inline-flex items-center gap-2 rounded-full bg-success-container px-3 py-1 font-mono text-mono-xs text-on-success-container">
              <span className="size-1.5 rounded-full bg-current" />
              Em estoque
            </span>
          )}
        </div>
        {product.searchOffer === null && (
          <p role="status" className="text-body-sm">
            A oferta da busca não está mais disponível nas mesmas condições.
            Confira as ofertas atuais.
          </p>
        )}
        {offerGroups.length > 0 ? (
          offerGroups.map((group, position) => (
            <OfferGroup
              key={group.best.offer.id}
              group={group}
              position={position}
              searchOffer={product.searchOffer}
              quantity={quantity}
            />
          ))
        ) : (
          <p className="text-on-surface-variant">Sem oferta disponível</p>
        )}
      </Card>
    </section>
  );
}

function OfferGroup({
  group,
  position,
  quantity,
  searchOffer,
}: OfferGroupProps) {
  const { best, others } = group;
  const id = `oferta-${position}`;
  let kind: OfferDetailsProps["kind"] = "store";
  if (best.offer.id === searchOffer) kind = "search";
  else if (position === 0 && searchOffer === undefined) kind = "primary";
  return (
    <div className="grid min-w-0 gap-3 border-t border-outline-variant pt-5">
      <OfferDetails row={best} kind={kind} id={id} quantity={quantity} />
      {others.length > 0 && (
        <details className="rounded-md border border-outline-variant bg-surface px-3">
          <summary
            aria-controls={`${id}-alternativas`}
            className="min-h-11 cursor-pointer scroll-mt-28 py-3 text-label-md text-primary"
          >
            Outras ofertas na {best.offer.store} ({others.length})
          </summary>
          <div
            id={`${id}-alternativas`}
            className="grid gap-4 divide-y divide-outline-variant py-3"
          >
            {others.map((row, index) => (
              <OfferDetails
                key={row.offer.id}
                id={`${id}-${index}`}
                row={row}
                kind="alternative"
                quantity={quantity}
              />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function OfferDetails({ row, quantity, kind, id }: OfferDetailsProps) {
  const primary = kind === "primary" || kind === "search";
  const label = {
    primary: "Menor preço",
    search: "Oferta da busca",
    store: "Menor preço na loja",
    alternative: "Outra condição",
  }[kind];
  const { offer, referenceCents, benefits, coverage } = row;
  return (
    <div
      role="group"
      aria-labelledby={`${id}-loja`}
      className="grid gap-3 text-body-sm not-first:pt-4"
    >
      <div className="grid gap-1 text-right">
        <p className="text-on-surface-variant">
          {label} · {quantity}
        </p>
        {referenceCents !== undefined && (
          <p className="text-on-surface-variant">
            Preço anterior no PIX ·{" "}
            <s className="inline-block font-mono tabular-nums">
              {formatBrlFromCents(referenceCents)}
            </s>
          </p>
        )}
        <p
          className={
            primary
              ? "font-mono text-mono-lg tabular-nums"
              : "font-mono text-mono-md tabular-nums"
          }
        >
          {formatBrlFromCents(offer.pixCents)}{" "}
          <span className="block font-sans text-label-md">no PIX à vista</span>
        </p>
        {benefits?.map((value) => (
          <p key={value} className="text-label-md">
            {benefitLabel(value)}
            {value === "cupom" && " · Não aplicado ao preço"}
          </p>
        ))}
        {coverage && <p className="text-on-surface-variant">{coverage}</p>}
      </div>
      <div className="grid gap-1">
        <h3 id={`${id}-loja`} className="text-label-lg">
          {offer.store}
        </h3>
        <OfferParties id={id} offer={offer} showDirectSale />
      </div>
      <div className="grid gap-1 border-t border-outline-variant pt-3 text-on-surface-variant">
        <OfferDisclosure id={id} offer={offer} />
        <ExitButton
          id={id}
          offerId={offer.id}
          store={offer.store}
          seller={offer.seller}
          primary={primary}
        />
      </div>
    </div>
  );
}

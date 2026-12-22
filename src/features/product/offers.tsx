import { ShoppingBag } from "lucide-react";
import { OfferDisclosure } from "@/components/catalog/offer-disclosure";
import { OfferParties } from "@/components/catalog/offer-parties";
import { Card } from "@/components/ui/card";
import { benefitLabel } from "@/features/catalog/benefit-labels";
import { formatBrlFromCents } from "@/lib/format-currency";
import type { PublishedProduct } from "./dal";
type OffersProps = { product: PublishedProduct };
type PrimaryOfferProps = {
  row: PublishedProduct["offers"][number];
  kit: boolean;
};

export function Offers({ product }: OffersProps) {
  const best = product.offers[0];
  return (
    <section aria-labelledby="ofertas">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            className="inline-flex items-center gap-2 text-title-md"
            id="ofertas"
          >
            <ShoppingBag size={18} aria-hidden="true" />
            Ofertas
          </h2>
          {best && (
            <span className="inline-flex items-center gap-2 rounded-full bg-success-container px-3 py-1 font-mono text-mono-xs text-on-success-container">
              <span className="size-1.5 rounded-full bg-current" />
              Em estoque
            </span>
          )}
        </div>
        {best ? (
          <PrimaryOffer
            row={best}
            kit={
              "unitsPerKit" in product.model &&
              Boolean(product.model.unitsPerKit)
            }
          />
        ) : (
          <p className="text-on-surface-variant">Sem oferta disponível</p>
        )}
      </Card>
    </section>
  );
}

function PrimaryOffer({ row, kit }: PrimaryOfferProps) {
  const { offer, referenceCents, benefits, coverage } = row;
  return (
    <div className="grid gap-3 border-t border-outline-variant pt-5 text-body-sm">
      <div className="grid gap-1">
        <p className="text-on-surface-variant">
          Menor preço · {kit ? "1 kit" : "1 unidade"}
        </p>
        {referenceCents !== undefined && (
          <p className="text-on-surface-variant">
            Preço anterior no PIX · <s>{formatBrlFromCents(referenceCents)}</s>
          </p>
        )}
        <p className="font-mono text-mono-lg tabular-nums">
          {formatBrlFromCents(offer.pixCents)}{" "}
          <span className="inline-block font-sans text-label-md">
            no PIX à vista
          </span>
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
        <p className="text-label-lg">{offer.store}</p>
        <OfferParties id="oferta-principal" offer={offer} showDirectSale />
      </div>
      <div className="grid gap-1 border-t border-outline-variant pt-3 text-on-surface-variant">
        <OfferDisclosure id="oferta-principal" offer={offer} />
      </div>
    </div>
  );
}

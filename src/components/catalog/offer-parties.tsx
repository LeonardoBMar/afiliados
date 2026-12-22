type OfferPartiesProps = {
  offer: {
    store: string;
    seller: string;
    directSale: boolean;
    fulfilledBy: "seller" | "platform";
  };
  id: string;
  showDirectSale?: boolean;
};
export function OfferParties({
  offer,
  id,
  showDirectSale = false,
}: OfferPartiesProps) {
  const { store, seller, fulfilledBy } = offer;
  return (
    <p
      id={id}
      className={
        !showDirectSale && offer.directSale && seller === store
          ? "sr-only"
          : "text-body-sm wrap-anywhere text-on-surface-variant"
      }
    >
      {fulfilledBy === "seller"
        ? `Vendido e entregue por ${seller}`
        : `Vendido por ${seller}. Entregue por ${store}`}
    </p>
  );
}

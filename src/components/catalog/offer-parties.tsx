type OfferPartiesProps = {
  offer: {
    store: string;
    seller: string;
    directSale: boolean;
    fulfilledBy: "seller" | "platform";
  };
  id: string;
};
export function OfferParties({ offer, id }: OfferPartiesProps) {
  const { store, seller, fulfilledBy } = offer;
  return (
    <p
      id={id}
      className={
        offer.directSale && seller === store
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

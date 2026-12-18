export function OfferParties({
  offer,
  id,
}: {
  offer: { store: string; seller: string; fulfilledBy: "seller" | "platform" };
  id: string;
}) {
  const { store, seller, fulfilledBy } = offer;
  return (
    <p
      id={id}
      className={
        seller === store
          ? "sr-only"
          : "text-body-sm wrap-anywhere text-on-surface-variant"
      }
    >
      {seller === store || fulfilledBy === "seller"
        ? `Vendido e entregue por ${seller}`
        : `Vendido por ${seller}. Entregue por ${store}`}
    </p>
  );
}

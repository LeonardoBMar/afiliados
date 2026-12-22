import { formatBrasiliaDateAtTime } from "@/lib/format-date";
type OfferDisclosureProps = {
  offer: { checkedAt: string; affiliate: boolean };
  id: string;
};
export function OfferDisclosure({ offer, id }: OfferDisclosureProps) {
  return (
    <>
      {" "}
      <p>
        Conferida{" "}
        <time dateTime={offer.checkedAt}>
          {formatBrasiliaDateAtTime(offer.checkedAt)}
        </time>
      </p>
      <p id={`${id}-link`}>
        {offer.affiliate
          ? "Link de afiliado · Podemos receber comissão."
          : "Sem link de afiliado."}
      </p>
    </>
  );
}

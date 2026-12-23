import { formatBrasiliaDateAtTime } from "@/lib/format-date";
type OfferDisclosureProps = {
  offer: { checkedAt: string; affiliate: boolean };
  id: string;
  sharedCommissionNotice?: boolean;
};
export function OfferDisclosure({
  offer,
  id,
  sharedCommissionNotice,
}: OfferDisclosureProps) {
  return (
    <>
      <p id={`${id}-hora`}>
        Conferida{" "}
        <time dateTime={offer.checkedAt}>
          {formatBrasiliaDateAtTime(offer.checkedAt)}
        </time>{" "}
        (Brasília)
      </p>
      <p id={`${id}-link`}>
        {offer.affiliate ? (
          <>
            Link de afiliado
            {!sharedCommissionNotice && " · Podemos receber comissão."}
          </>
        ) : (
          "Sem link de afiliado."
        )}
      </p>
    </>
  );
}

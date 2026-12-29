import { formatBrlFromCents } from "@/lib/format-currency";
const direction = {
  parts: "a mais pelo PC",
  desktop: "a mais pelas peças",
  tie: "",
};
type PriceDifferenceProps = {
  prices: { differenceCents: number; cheaperModality: keyof typeof direction };
};
export function PriceDifference({ prices }: PriceDifferenceProps) {
  return (
    <p className="font-semibold">
      Diferença no PIX · {formatBrlFromCents(prices.differenceCents)}{" "}
      {direction[prices.cheaperModality]}
    </p>
  );
}

"use client";
import { useId, useState } from "react";
import { PriceDifference } from "@/components/catalog/price-difference";
import { Button } from "@/components/ui/button";
import { DesktopPreview, pendingLabel } from "@/features/build/desktop-preview";
import { ImportRecommendationButton } from "@/features/build/import-recommendation-button";
import { DesktopOffers } from "@/features/product/desktop-offers";
import { compareCommercialTotals } from "@/features/recommendations/modality-decision";
import { formatBrlFromCents } from "@/lib/format-currency";
import { productUrl } from "@/lib/product-navigation";
import { compareParts, prepareDesktop } from "./actions";
import type { ComponentProps } from "react";

type ProductProps = { modelId: string; revision: number; scenario?: string };
type DesktopPurchaseProps = ProductProps &
  Pick<ComponentProps<typeof DesktopOffers>, "offers" | "choices"> & {
    exact: boolean;
  };
type SelectionProps = ProductProps & { offerId: string };
type Quote = NonNullable<Awaited<ReturnType<typeof compareParts>>>;
export function DesktopPurchase({
  offers,
  choices,
  exact,
  ...product
}: DesktopPurchaseProps) {
  return (
    <DesktopOffers
      offers={offers}
      choices={choices}
      renderActions={(offerId) =>
        exact ? (
          <PartsActions key={offerId} {...product} offerId={offerId} />
        ) : (
          <p className="text-body-sm">
            Sem a composição exata, não é possível comparar estas peças ou
            importá-las na Bancada.
          </p>
        )
      }
    />
  );
}
function PartsActions({
  modelId,
  revision,
  scenario,
  offerId,
}: SelectionProps) {
  const title = useId();
  const reference = {
    origin: { kind: "desktop", id: modelId, revision },
    offerId,
  } as const;
  const [result, setResult] = useState<Quote | "pending" | "failed">();
  const pending = result === "pending";
  const expanded = typeof result === "object";
  async function compare() {
    if (pending) return;
    if (expanded) {
      setResult(undefined);
      return;
    }
    setResult("pending");
    try {
      setResult((await compareParts(reference, scenario)) ?? "failed");
    } catch {
      setResult("failed");
    }
  }
  return (
    <div className="grid gap-3 border-t border-outline-variant pt-4">
      <Button
        tone="neutral"
        aria-expanded={expanded}
        aria-disabled={pending}
        onClick={compare}
      >
        {expanded ? "Ocultar comparação" : "Comparar com peças"}
      </Button>
      <p role="status" className="text-body-sm empty:hidden">
        {pending && "Conferindo preços das peças…"}
        {result === "failed" &&
          "Não foi possível conferir esta oferta. Revise o vendedor e tente novamente."}
        {expanded && "Comparação disponível."}
      </p>
      {expanded && (
        <section
          aria-labelledby={title}
          className="grid scroll-mt-28 gap-3 text-body-sm"
        >
          <h3 id={title} className="text-title-md">
            PC montado ou peças?
          </h3>
          <PartsQuote quote={result} />
        </section>
      )}
      <ImportRecommendationButton
        desktop
        productPath={productUrl(modelId)}
        disabled={pending}
        read={(base) => prepareDesktop(reference, scenario, base)}
      />
    </div>
  );
}
function PartsQuote({ quote: { desktop, pc } }: { quote: Quote }) {
  const complete = pc.status === "total";
  const prices =
    complete && desktop.priceCents !== undefined
      ? compareCommercialTotals(
          { kind: "complete", totalCents: desktop.priceCents },
          { kind: "complete", totalCents: pc.knownCents },
        )
      : undefined;
  return (
    <>
      <p className="text-label-lg">
        {complete ? "Total" : "Subtotal"} das peças no PIX ·{" "}
        {formatBrlFromCents(pc.knownCents)}
      </p>
      {pc.pending > 0 && (
        <p>
          {pendingLabel(pc.pending, true)}. A diferença exige todos os preços.
        </p>
      )}
      {prices?.comparable && <PriceDifference prices={prices} />}
      <DesktopPreview desktop={desktop} comparing />
    </>
  );
}

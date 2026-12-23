"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { productUrl, rememberProduct } from "@/lib/product-navigation";
import { recordSearchEvent } from "@/lib/search-metrics";
type SearchVisitProps = {
  event: "results" | "empty" | "detail";
  filtered?: boolean;
};
type LegacyProductProps = { modelId: string; origin: string };
export function SearchVisit({ event, filtered }: SearchVisitProps) {
  const recorded = useRef(false);
  useEffect(() => {
    if (recorded.current) return;
    recorded.current = true;
    recordSearchEvent(event);
    if (filtered) recordSearchEvent("filter");
  }, [event, filtered]);
  return null;
}

export function LegacyProduct({ modelId, origin }: LegacyProductProps) {
  const opening = useRef(false);
  useEffect(() => {
    if (opening.current) return;
    opening.current = true;
    window.location.replace(rememberProduct(modelId, origin));
  }, [modelId, origin]);
  return (
    <Link className="underline" href={productUrl(modelId)}>
      Abrir detalhes do produto
    </Link>
  );
}

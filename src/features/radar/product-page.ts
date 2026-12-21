import {
  compareId,
  indexOffers,
  referencePrice,
} from "@/features/catalog/availability";
import type { RadarCatalog, RadarRequest } from "./schemas";
export function productPage(
  catalog: RadarCatalog,
  now: number,
  view: RadarRequest["view"],
) {
  const select = indexOffers(catalog, now);
  const products = catalog.models.flatMap((model) => {
    const offer = select(model.id, 1).offers[0];
    return offer
      ? [{ model, offer, referenceCents: referencePrice(offer) }]
      : [];
  });
  products.sort(
    (a, b) =>
      Number(!!b.referenceCents) - Number(!!a.referenceCents) ||
      Date.parse(b.offer.checkedAt) - Date.parse(a.offer.checkedAt) ||
      compareId(a.model.id, b.model.id),
  );
  return view === "highlights"
    ? (["component", "peripheral"] as const).flatMap((kind) =>
        products.filter((p) => p.model.kind === kind).slice(0, 2),
      )
    : products;
}

export function highlightIds(catalog: RadarCatalog, now: number) {
  return new Set(
    productPage(catalog, now, "highlights").map(({ model }) => model.id),
  );
}

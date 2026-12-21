import { matchesFacets } from "./facets";
import type { CommercialFilters, ResultItem } from "./result-schemas";
export function emptyReason(
  items: ResultItem[],
  filters: CommercialFilters,
  total: number,
  ceiling?: number,
) {
  if (total) return;
  const candidates = items.filter((i) => matchesFacets(i, filters));
  if (!items.length) return "text";
  if (
    filters.inStock &&
    candidates.some((i) => i.pixCents === undefined) &&
    !filters.minPriceCents &&
    !filters.maxPriceCents &&
    !ceiling
  )
    return "stock";
  return "filters";
}

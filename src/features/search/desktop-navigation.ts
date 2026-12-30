import { profileLabel } from "@/features/catalog/profile-labels";
import { desktopFilters } from "./facet-links";
import { queryPlan } from "./facets";
import { listUrl, readFilters } from "./navigation";
import { searchInputSchema } from "./result-schemas";
import type { CommercialFilters } from "./result-schemas";
import type { UsageProfile } from "@/features/catalog/schemas";
import type { DesktopAccess } from "@/lib/desktop-access";

export function desktopNavigation(
  pathname: string,
  params: URLSearchParams,
  context?: { budgetCents?: number; profile?: UsageProfile },
): DesktopAccess {
  if (pathname !== "/busca")
    return {
      section: pathname === "/perifericos" ? "peripherals" : undefined,
      href: desktopHref(
        context?.budgetCents,
        context?.profile && [profileLabel(context.profile)],
      ),
    };
  const parsed = readFilters(params);
  const filters = parsed.success ? parsed.data : parsed.recovered;
  const queries = params.getAll("q");
  const query =
    queries.length === 1
      ? searchInputSchema.safeParse(queries[0]).data
      : undefined;
  const { effective, criteria } = queryPlan(query ?? "", filters);
  const priced = applyCeiling(effective, criteria.maxPriceCents);
  return {
    href: listUrl("", desktopFilters(priced)),
    section: searchSection(effective),
  };
}

function desktopHref(maxPriceCents?: number, profiles?: string[]) {
  return listUrl("", {
    maxPriceCents,
    facets: { categoria: ["computador"], finalidade: profiles },
  });
}

function applyCeiling(filters: CommercialFilters, ceiling?: number) {
  if (!ceiling || (filters.maxPriceCents && filters.maxPriceCents <= ceiling))
    return filters;
  const { minPriceCents } = filters;
  return {
    ...filters,
    maxPriceCents: ceiling,
    minPriceCents:
      minPriceCents && minPriceCents > ceiling ? undefined : minPriceCents,
  };
}

function searchSection(filters?: CommercialFilters) {
  if (filters?.offersOnly) return "offers";
  const categories = filters?.facets?.categoria;
  return categories?.length === 1 && categories[0] === "computador"
    ? "build"
    : "search";
}

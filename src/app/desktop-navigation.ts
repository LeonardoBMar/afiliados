import { profileLabel } from "@/features/catalog/profile-labels";
import {
  defaultGamingProfile,
  usageProfileSchema,
} from "@/features/catalog/schemas";
import { readGuidedAnswers } from "@/features/recommendations/url-answers";
import { desktopFilters } from "@/features/search/facet-links";
import { queryPlan } from "@/features/search/facets";
import { listUrl, readFilters } from "@/features/search/navigation";
import { searchInputSchema } from "@/features/search/result-schemas";
import type { GuidedAnswers } from "@/features/recommendations/url-answers";
import type { CommercialFilters } from "@/features/search/result-schemas";
import type { DesktopAccess } from "@/lib/desktop-access";

export function desktopNavigation(
  pathname: string,
  params: URLSearchParams,
): DesktopAccess {
  if (pathname === "/" || pathname === "/modo-guiado") {
    const { budgetCents, ...answers } = readGuidedAnswers(params);
    const parsed = publicProfile(pathname, answers);
    return { href: desktopHref(budgetCents, parsed && [profileLabel(parsed)]) };
  }
  if (pathname !== "/busca") return { href: desktopHref() };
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

function publicProfile(pathname: string, answers: GuidedAnswers) {
  if (pathname === "/") {
    if (!answers.game && !answers.priority) return;
    return usageProfileSchema.safeParse({ ...defaultGamingProfile, ...answers })
      .data;
  }
  return usageProfileSchema.safeParse(
    answers.purpose === "study-work"
      ? answers
      : { ...answers, resolution: defaultGamingProfile.resolution },
  ).data;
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

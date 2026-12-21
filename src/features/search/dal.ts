import "server-only";
import { developmentCatalog } from "@/server/catalog/development-source";
import { createSearchQuery } from "./queries";
import { createSuggestionQuery } from "./suggestions";

import type { CommercialFilters, Preview } from "./result-schemas";
export function readResults(
  query: string,
  preview?: Preview,
  filters?: CommercialFilters,
) {
  return createSearchQuery(developmentCatalog({ journey: "search" }))(
    query,
    preview,
    filters,
  );
}

export function readSuggestions(query: string, filters?: CommercialFilters) {
  return createSuggestionQuery(developmentCatalog({ journey: "search" }))(
    query,
    filters,
  );
}

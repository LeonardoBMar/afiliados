import "server-only";
import { developmentCatalog } from "@/server/catalog/development-source";
import { createSearchQuery } from "./queries";
import { createSuggestionQuery } from "./suggestions";

import type { Preview } from "./result-schemas";
export function readResults(query: string, preview?: Preview) {
  return createSearchQuery(developmentCatalog({ journey: "search" }))(
    query,
    preview,
  );
}

export function readSuggestions(query: string) {
  return createSuggestionQuery(developmentCatalog({ journey: "search" }))(
    query,
  );
}

import "server-only";
import { developmentCatalog } from "@/server/catalog/development-source";
import { createSearchQuery } from "./queries";
import { createSuggestionQuery } from "./suggestions";

export function readResults(query: string) {
  return createSearchQuery(developmentCatalog({ journey: "search" }))(query);
}

export function readSuggestions(query: string) {
  return createSuggestionQuery(developmentCatalog({ journey: "search" }))(
    query,
  );
}

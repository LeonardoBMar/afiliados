import "server-only";
import { developmentCatalog } from "@/server/catalog/development-source";
import { createSearchQuery, searchSliceSchema } from "./queries";
import { createSuggestionQuery } from "./suggestions";

import type {
  CommercialFilters,
  Preview,
  SearchOption,
  SearchResult,
} from "./result-schemas";
export function readResults(
  query: string,
  preview?: Preview,
  filters?: CommercialFilters,
): Promise<SearchResult> {
  return createSearchQuery(
    developmentCatalog({ journey: "search", scenario: filters?.scenario }),
  )(query, preview, filters);
}

export function readSuggestions(
  query: string,
  filters?: CommercialFilters,
): Promise<SearchOption[]> {
  return createSuggestionQuery(
    developmentCatalog({ journey: "search", scenario: filters?.scenario }),
  )(query, filters);
}

export async function readDemoTower(): Promise<
  { modelId: string; quantity: number }[]
> {
  const source = developmentCatalog({ journey: "search" });
  const { configurations } = searchSliceSchema.parse(
    await source.load({
      kind: "search",
      query: "",
      suggestions: false,
      preview: { item: "torre-a", revisao: "1" },
    }),
  );
  const tower = configurations.find(
    (t) => t.id === "torre-a" && t.revision === 1 && t.status === "published",
  );
  if (!tower) throw new Error("Recomendação indisponível.");
  return tower.items;
}

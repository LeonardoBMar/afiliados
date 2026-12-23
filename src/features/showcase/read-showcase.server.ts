import "server-only";

import { isDevelopment } from "@/lib/env/server";
import { developmentCatalog } from "@/server/catalog/development-source";
import { showcaseScenarioSchema } from "./preview-scenarios";
import { previewShowcase } from "./preview.server";
import type { Showcase, ShowcaseFilters } from "./schemas";
import type { CatalogProvider } from "@/server/catalog/development-source";

export function createReadShowcase(
  source: CatalogProvider,
): (
  filters: ShowcaseFilters,
  params: URLSearchParams,
  retry?: boolean,
) => Promise<Showcase> {
  return async function readShowcase(filters, params, retry = false) {
    if (!isDevelopment) return { status: "empty" };
    const scene = showcaseScenarioSchema.safeParse(
      params.get("vitrineCenario"),
    );
    const result = await previewShowcase(filters, scene.data, {
      source,
      retry,
    });
    const { status } = result;

    if (status === "available")
      return {
        status,
        cards: result.cards.map(({ items, ...card }) => ({
          ...card,
          items: items.map(({ model, quantity }) => ({ model, quantity })),
        })),
      };
    if (status === "over-budget")
      return {
        status,
        minimumCents: result.minimumCents,
        missingCents: result.missingCents,
      };
    if (status === "unavailable") return { status, reason: result.reason };
    return { status };
  };
}

export const readShowcase = createReadShowcase(developmentCatalog);

import "server-only";
import { isDevelopment } from "../../lib/env/server";

import { createShowcaseQuery } from "./queries";
import { pricedShowcaseSchema, type TowerIllustration } from "./schemas";
import {
  developmentCatalog,
  type CatalogProvider,
} from "@/server/catalog/development-source";
import {
  showcaseScenarioSchema,
  type ShowcaseScenario,
} from "./preview-scenarios";

const illustrations = new Map<string, TowerIllustration>([
  ["torre-a", "essencial"],
  ["torre-b", "equilibrada"],
  ["torre-c", "desempenho"],
]);

export async function previewShowcase(
  input: unknown,
  scenario: ShowcaseScenario = "full-showcase",
  {
    source = developmentCatalog,
    retry = false,
  }: { source?: CatalogProvider; retry?: boolean } = {},
) {
  if (!isDevelopment)
    throw new Error("Simulações disponíveis apenas em desenvolvimento.");
  const selected = showcaseScenarioSchema.parse(scenario);
  const catalog = source({ journey: "showcase", scenario: selected, retry });
  const query = createShowcaseQuery(catalog.load, catalog.clock);
  const result = await query(input);
  if (result.status === "available") {
    result.cards = result.cards.map((card) => ({
      ...card,
      illustration:
        selected === "missing-image" && card.id === "torre-a"
          ? undefined
          : illustrations.get(card.id),
    }));
  }
  return {
    ...pricedShowcaseSchema.parse(result),
    simulation: true,
    scenario: selected,
  } as const;
}

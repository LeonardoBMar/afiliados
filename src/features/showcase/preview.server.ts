import "server-only";
import { isDevelopment } from "@/lib/env/server";
import { developmentCatalog } from "@/server/catalog/development-source";
import { showcaseScenarioSchema } from "./preview-scenarios";
import { createShowcaseQuery } from "./queries";
import { pricedShowcaseSchema } from "./schemas";
import type { ShowcaseScenario } from "./preview-scenarios";
import type { TowerIllustration } from "./schemas";
import type { CatalogProvider } from "@/server/catalog/development-source";
import type { z } from "zod";

type ShowcasePreview = Readonly<
  z.infer<typeof pricedShowcaseSchema> & {
    simulation: true;
    scenario: ShowcaseScenario;
  }
>;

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
): Promise<ShowcasePreview> {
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
  };
}

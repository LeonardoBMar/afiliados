import "server-only";
import { setTimeout } from "node:timers/promises";
import { isDevelopment } from "../../lib/env/server";

import { createShowcaseQuery } from "./queries";
import { showcaseSchema, type TowerIllustration } from "./schemas";
import type { ShowcaseScenario } from "../../mocks/showcase";

const illustrations = new Map<string, TowerIllustration>([
  ["torre-a", "essencial"],
  ["torre-b", "equilibrada"],
  ["torre-c", "desempenho"],
]);

export async function previewShowcase(
  input: unknown,
  scenario: ShowcaseScenario = "full-showcase",
) {
  if (!isDevelopment)
    throw new Error("Simulações disponíveis apenas em desenvolvimento.");
  const { createShowcaseCatalog, showcaseScenarioSchema } =
    await import("../../mocks/showcase");
  const { referenceTime } = await import("../../mocks/catalog");
  const selected = showcaseScenarioSchema.parse(scenario);
  if (selected === "slow-response") await setTimeout(2500);
  const query = createShowcaseQuery(
    async () => createShowcaseCatalog(selected),
    () => new Date(referenceTime),
  );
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
    ...showcaseSchema.parse(result),
    simulation: true,
    scenario: selected,
  } as const;
}

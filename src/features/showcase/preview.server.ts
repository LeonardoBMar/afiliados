import "server-only";
import { isDevelopment } from "../../lib/env/server";

import { createShowcaseQuery } from "./queries";
import type { ShowcaseScenario } from "../../mocks/showcase";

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
  const query = createShowcaseQuery(
    async () => createShowcaseCatalog(selected),
    () => new Date(referenceTime),
  );
  return {
    ...(await query(input)),
    simulation: true,
    scenario: selected,
  } as const;
}

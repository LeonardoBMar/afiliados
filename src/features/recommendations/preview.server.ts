import "server-only";

import { isDevelopment } from "../../lib/env/server";
import type { Scenario } from "./preview-scenarios";

export async function previewRecommendation(
  input: unknown,
  scenario: Scenario = "available",
) {
  if (!isDevelopment)
    throw new Error("Simulações disponíveis apenas em desenvolvimento.");
  const { createMockQuery } = await import("../../mocks/recommendations");
  return createMockQuery(scenario)(input);
}

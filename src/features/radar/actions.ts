"use server";

import { readRadar, revalidateRadar } from "./dal";
import { radarScenarioSchema } from "./preview-scenarios";
import { radarRequestSchema } from "./schemas";

export async function verifyRadarSelection(input: unknown, scenario: unknown) {
  return revalidateRadar(input, radarScenarioSchema.parse(scenario));
}

export async function retryRadar(input: unknown, scenario: unknown) {
  const { view } = radarRequestSchema.parse(input);
  return readRadar(view, radarScenarioSchema.parse(scenario), true);
}

"use server";

import { readRadar, revalidateRadar } from "./dal";
import { radarScenarioSchema } from "./preview-scenarios";
import { radarRequestSchema, radarSelectionSchema } from "./schemas";
import type { RadarResult, RadarRevalidation } from "./schemas";

export async function verifyRadarSelection(
  input: unknown,
  scenario: unknown,
): Promise<RadarRevalidation> {
  const selected = radarSelectionSchema.safeParse(input);
  const parsed = radarScenarioSchema.safeParse(scenario);
  if (!selected.success || !parsed.success) return { status: "unavailable" };
  return revalidateRadar(selected.data, parsed.data);
}

export async function retryRadar(
  input: unknown,
  scenario: unknown,
): Promise<RadarResult | { status: "failed" }> {
  const request = radarRequestSchema.safeParse(input);
  const parsed = radarScenarioSchema.safeParse(scenario);
  if (!request.success || !parsed.success) return { status: "failed" };
  return readRadar(request.data.view, parsed.data, true);
}

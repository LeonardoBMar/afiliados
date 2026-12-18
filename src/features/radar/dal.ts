import "server-only";
import { highlightIds } from "./product-page";

import { developmentCatalog } from "@/server/catalog/development-source";
import { isDevelopment } from "@/lib/env/server";
import { createRadarQuery, createRadarRevalidation } from "./queries";
import type { RadarScenario } from "./preview-scenarios";
import type { RadarRequest, RadarResult, RadarRevalidation } from "./schemas";

export async function readRadar(
  view: RadarRequest["view"],
  scenario: RadarScenario,
  retry = false,
): Promise<RadarResult> {
  if (!isDevelopment) return { status: "empty" };
  const { load, clock } = developmentCatalog({
    journey: "radar",
    highlightIds,
    scenario,
    phase: retry ? "retry" : "initial",
  });
  return createRadarQuery(load, clock)({ view });
}

export async function revalidateRadar(
  input: unknown,
  scenario: RadarScenario,
): Promise<RadarRevalidation> {
  if (!isDevelopment) return { status: "unavailable" };
  const { load, clock } = developmentCatalog({
    journey: "radar",
    highlightIds,
    scenario,
    phase: "verify",
  });
  return createRadarRevalidation(load, clock)(input);
}

import "server-only";

import { isDevelopment } from "@/lib/env/server";
import { createRadarQuery, createRadarRevalidation } from "./queries";
import type { RadarScenario } from "./preview-scenarios";
import type { RadarRequest, RadarResult, RadarRevalidation } from "./schemas";

async function loadPreview(
  scenario: RadarScenario,
  phase: "initial" | "retry" | "verify",
) {
  const { createRadarCatalog, radarTime } = await import("../../mocks/radar");
  return {
    load: async () => {
      if (scenario === "slow-response" && phase === "initial")
        await new Promise<void>((resolve) => setTimeout(resolve, 1_500));
      return createRadarCatalog(scenario, phase);
    },
    clock: () => new Date(radarTime),
  };
}

export async function readRadar(
  view: RadarRequest["view"],
  scenario: RadarScenario,
  retry = false,
): Promise<RadarResult> {
  if (!isDevelopment) return { status: "empty" };
  const { load, clock } = await loadPreview(
    scenario,
    retry ? "retry" : "initial",
  );
  return createRadarQuery(load, clock)({ view });
}

export async function revalidateRadar(
  input: unknown,
  scenario: RadarScenario,
): Promise<RadarRevalidation> {
  if (!isDevelopment) return { status: "unavailable" };
  const { load, clock } = await loadPreview(scenario, "verify");
  return createRadarRevalidation(load, clock)(input);
}

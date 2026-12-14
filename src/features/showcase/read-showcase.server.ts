import "server-only";

import { isDevelopment } from "@/lib/env/server";
import { previewShowcase } from "./preview.server";
import type { Showcase, ShowcaseFilters } from "./schemas";

export async function readShowcase(
  filters: ShowcaseFilters,
  params: URLSearchParams,
  retry = false,
): Promise<Showcase> {
  if (!isDevelopment) return { status: "empty" };
  const { showcaseScenarioSchema } = await import("../../mocks/showcase");
  const scene = showcaseScenarioSchema.safeParse(params.get("vitrineCenario"));
  const scenario = scene.data === "failure" && retry ? undefined : scene.data;
  const result = await previewShowcase(filters, scenario);
  const { status } = result;

  if (status === "available") return { status, cards: result.cards };
  if (status === "over-budget")
    return {
      status,
      minimumCents: result.minimumCents,
      missingCents: result.missingCents,
    };
  if (status === "unavailable") return { status, reason: result.reason };
  return { status };
}

import "server-only";

import { isDevelopment } from "@/lib/env/server";
import { previewShowcase } from "./preview.server";
import type { Showcase, ShowcaseFilters } from "./schemas";

export async function readShowcase(
  filters: ShowcaseFilters,
): Promise<Showcase> {
  if (!isDevelopment) return { status: "empty" };
  const result = await previewShowcase(filters);
  const { status } = result;

  if (status === "available") return { status, cards: result.cards };
  if (status === "over-budget")
    return {
      status,
      minimumCents: result.minimumCents,
      missingCents: result.missingCents,
    };
  return { status };
}

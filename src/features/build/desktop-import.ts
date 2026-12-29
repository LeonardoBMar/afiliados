import { fullCategoryLabels } from "@/features/catalog/category-labels";
import { desktopImportReferenceSchema } from "@/features/catalog/recommendation-reference";
import { priceComparison } from "./pricing";
import { diagnoseImport } from "./recommendation-import";
import {
  buildSchema,
  recommendationChanges,
  recommendationSchema,
  restoreComponents,
} from "./schemas";
import { recordSchema } from "./stored-record";
import type { DesktopPreview } from "./build-impact";
import type {
  readRecommendationImport,
  reviewImport,
} from "./recommendation-import";

import type { Model } from "@/features/catalog/schemas";

type Desktop = {
  name: string;
  slug: string;
  priceCents: number | undefined;
  items: {
    modelId: string;
    quantity: number;
    unitsPerKit?: number;
    included: Model["included"];
  }[];
};
function previewItems(
  desktop: Desktop,
  lines: NonNullable<Awaited<ReturnType<typeof priceComparison>>["lines"]>,
) {
  const items: DesktopPreview["items"] = [];
  for (const part of desktop.items) {
    const line = lines.find((row) => row.modelId === part.modelId);
    if (!line?.name || line.status === "archived" || !line.position) return;
    items.push({
      modelId: part.modelId,
      name: line.name,
      quantity: line.quantity,
      unitsPerKit: part.unitsPerKit,
      included: part.included.map((role) => fullCategoryLabels[role]),
      reused: line.mode === "reuse",
      priceCents: line.offer?.pixCents,
    });
  }
  return items;
}

export async function reviewDesktopImport(
  {
    prices,
    diagnose,
  }: Pick<Parameters<typeof reviewImport>[0], "prices" | "diagnose">,
  reference: unknown,
  current: unknown,
  desktop: Desktop,
): ReturnType<typeof readRecommendationImport> {
  const base = recordSchema
    .partial({ updatedAt: true })
    .safeParse(current).data;
  const request = desktopImportReferenceSchema.safeParse(reference).data;
  if (!base || !request) return;
  const recommendation = recommendationSchema.safeParse({
    ...request,
    items: restoreComponents(base.items, desktop.items),
  }).data;
  if (!recommendation) return;
  const { items, removed } = recommendationChanges(base, recommendation.items);
  const proposed = buildSchema.safeParse({ ...base, ...request, items }).data;
  if (!proposed) return;
  const { impact, lines, labels } = await priceComparison(
    prices,
    base,
    proposed,
  );
  if (!lines || !impact.pc) return;
  const preview = previewItems(desktop, lines);
  if (!preview) return;
  impact.desktop = {
    name: desktop.name,
    slug: desktop.slug,
    revision: request.origin.revision,
    priceCents: desktop.priceCents,
    budgetCents: request.budgetCents,
    items: preview,
  };
  if (impact.pc.status !== "total") delete impact.differenceCents;
  return diagnoseImport(diagnose, proposed, {
    command: { type: "import", confirm: true, ...recommendation },
    impact: { ...impact, quoteChange: undefined },
    labels,
    removed,
    selections: lines.map((line) => line.offer?.selection),
  });
}

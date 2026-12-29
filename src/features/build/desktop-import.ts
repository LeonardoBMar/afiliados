import { fullCategoryLabels } from "@/features/catalog/category-labels";
import { priceComparison } from "./pricing";
import { diagnoseImport } from "./recommendation-import";
import {
  buildSchema,
  desktopRecommendationSchema,
  recommendationChanges,
  restoreComponents,
} from "./schemas";
import type { DesktopPreview } from "./build-impact";
import type { reviewImport } from "./recommendation-import";
import type { Build } from "./schemas";
import type { DesktopImportReference } from "@/features/catalog/recommendation-reference";
import type { Model } from "@/features/catalog/schemas";

type Desktop = {
  name: string;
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
  reference:
    DesktopImportReference | Pick<DesktopImportReference, "origin" | "offerId">,
  base: Build,
  desktop: Desktop,
) {
  const quote = await desktopQuote(prices, reference, base, desktop);
  if (!quote) return;
  const { impact, proposed, lines, labels, recommendation, removed, preview } =
    quote;
  impact.desktop = preview;
  if (impact.pc?.status !== "total") delete impact.differenceCents;
  return diagnoseImport(diagnose, proposed, {
    command: { type: "import", confirm: true, ...recommendation },
    impact: { ...impact, quoteChange: undefined },
    labels,
    removed,
    selections: lines.map((line) => line.offer?.selection),
  });
}

export async function compareDesktopParts(
  prices: Parameters<typeof priceComparison>[0],
  origin: DesktopImportReference["origin"],
  desktop: Desktop,
) {
  const result = await desktopQuote(
    prices,
    { origin },
    { formatVersion: 1, editRevision: 0, items: [] },
    desktop,
  );
  if (result) return { desktop: result.preview, pc: result.pc };
}
async function desktopQuote(
  prices: Parameters<typeof priceComparison>[0],
  reference: DesktopImportReference | Pick<DesktopImportReference, "origin">,
  base: Build,
  desktop: Desktop,
) {
  const { profile, budgetCents } = "profile" in reference ? reference : base;
  const request = { origin: reference.origin, profile, budgetCents };
  const recommendation = desktopRecommendationSchema.safeParse({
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
  const details = {
    name: desktop.name,
    revision: request.origin.revision,
    priceCents: desktop.priceCents,
    items: preview,
  };
  return {
    preview: details,
    pc: impact.pc,
    impact,
    proposed,
    lines,
    labels,
    recommendation,
    removed,
  };
}

import { z } from "zod";
import { evaluateTowers, indexOffers } from "@/features/catalog/availability";
import { readCatalog } from "@/features/catalog/read";
import {
  catalogItemSchema,
  modelSchema,
  offerSchema,
  profileKey,
} from "@/features/catalog/schemas";

import { hasUniqueValues } from "@/lib/unique-values";
import { sameSnapshot } from "./coordination";
import { readBuildComparison } from "./pricing";
import {
  buildSchema,
  recommendationChanges,
  recommendationSchema,
} from "./schemas";
import { recordSchema } from "./stored-record";
import { conflictDescriptions } from "./workbench-diagnosis";
import type { readWorkbenchCompatibility } from "./actions";
import type { Context } from "./coordination";
import type { openBuildStore } from "./local-store";
import type { Build, BuildItem } from "./schemas";
import type { AvailableTower } from "@/features/catalog/availability";
import type { CatalogSource } from "@/features/catalog/read";

const referencePartSchema = catalogItemSchema.extend({
  role: modelSchema.shape.role,
  included: modelSchema.shape.included,
  unitsPerKit: modelSchema.shape.unitsPerKit,
  offerId: offerSchema.shape.id,
});
export const recommendationReferenceSchema = recommendationSchema.extend({
  confirmedTotalCents: recommendationSchema.shape.budgetCents,
  items: z
    .array(referencePartSchema)
    .min(1)
    .refine((items) => hasUniqueValues(items.map((part) => part.modelId))),
});

const importInputSchema = z.strictObject({
  base: recordSchema.partial({ updatedAt: true }),
  reference: recommendationReferenceSchema,
});
type Reference = z.infer<typeof recommendationReferenceSchema>;
function samePart(
  { model, quantity }: AvailableTower["items"][number],
  expected: Reference["items"][number],
) {
  return (
    expected.quantity === quantity &&
    expected.role === model.role &&
    expected.unitsPerKit === model.unitsPerKit &&
    expected.included.length === model.included.length &&
    model.included.every((role) => expected.included.includes(role))
  );
}

function retainedChoice(
  base: Build,
  part: AvailableTower["items"][number],
  select: ReturnType<typeof indexOffers>,
) {
  const prior = base.items.find(
    (item) =>
      item.modelId === part.model.id &&
      item.quantity === part.quantity &&
      item.kind === "component",
  );
  if (!prior) return;
  if (prior.mode === "reuse") return { item: prior, cost: 0 };
  if (!prior.offerId) return;
  const offer = select(
    prior.modelId,
    prior.quantity,
    prior.offerId,
  ).offers.find((o) => o.id === prior.offerId);
  if (offer) return { item: prior, cost: offer.pixCents };
}

function resolveParts(
  tower: AvailableTower,
  reference: Reference,
  base: Build,
  select: ReturnType<typeof indexOffers>,
) {
  const items: BuildItem[] = [];
  let total = 0;
  let expectedCost = 0;
  for (const part of tower.items) {
    const { model, quantity, offers } = part;
    const expected = reference.items.find((item) => item.modelId === model.id);
    if (!expected || !samePart(part, expected)) return;
    const selected = offers.find((offer) => offer.id === expected.offerId);
    if (!selected) return;
    total += selected.pixCents;
    const retained = retainedChoice(base, part, select);
    expectedCost += retained?.cost ?? selected.pixCents;
    items.push(
      retained?.item ?? {
        modelId: model.id,
        quantity,
        kind: "component",
        mode: "buy",
        offerId: selected.id,
      },
    );
  }
  if (!Number.isSafeInteger(total)) return;
  return { items, total, expectedCost };
}

function changesPreferences(base: Build, reference: Reference) {
  return (
    base.budgetCents !== reference.budgetCents ||
    !base.profile ||
    profileKey(base.profile) !== profileKey(reference.profile)
  );
}

async function resolveRecommendation(
  source: CatalogSource,
  reference: Reference,
  base: Build,
) {
  const { origin, profile, items } = reference;
  const { catalog, now } = await readCatalog(source, {
    kind: "selection",
    ...origin,
    profile,
    modelIds: items.map((i) => i.modelId),
  });
  const choices = new Map(items.map((i) => [i.modelId, i.offerId]));
  const result = evaluateTowers(catalog, profile, now, { ...origin, choices });
  if (result.status !== "available") return;
  const tower = result.towers.find(
    (t) => t.id === origin.id && t.revision === origin.revision,
  );
  if (!tower || tower.items.length !== items.length) return;
  const parts = resolveParts(tower, reference, base, indexOffers(catalog, now));
  if (!parts) return;
  const { items: resolvedItems, total, expectedCost } = parts;
  const previousCents = reference.confirmedTotalCents;
  return {
    items: resolvedItems,
    expectedCost,
    quoteChange:
      total === previousCents
        ? undefined
        : { previousCents, currentCents: total },
  };
}

export async function readRecommendationImport(
  source: CatalogSource,
  input: unknown,
  current: unknown,
  prices: CatalogSource,
) {
  const parsed = importInputSchema.safeParse({
    base: current,
    reference: input,
  });
  if (!parsed.success) return;
  const { base, reference } = parsed.data;
  const { origin, profile, budgetCents } = reference;
  const resolved = await resolveRecommendation(source, reference, base);
  if (!resolved) return;
  const recommendation = recommendationSchema.parse({
    origin,
    profile,
    budgetCents,
    items: resolved.items,
  });
  const changes = recommendationChanges(base, resolved.items);
  const confirm =
    resolved.quoteChange !== undefined ||
    (changes.hasComponents &&
      (changes.compositionChanged || changesPreferences(base, reference)));
  const proposed = { ...base, ...recommendation, items: changes.items };
  const { impact, labels } = await readBuildComparison(prices, base, proposed);
  if (impact.pc?.status !== "total") return;
  const command = {
    type: "import",
    ...recommendation,
    confirm:
      confirm ||
      impact.pc.knownCents > budgetCents ||
      impact.pc.knownCents !== resolved.expectedCost,
  } as const;
  return {
    command,
    impact: { ...impact, quoteChange: resolved.quoteChange },
    removed: changes.removed,
    labels,
  };
}

export async function reviewImport(
  {
    source,
    prices,
    diagnose,
  }: {
    source: CatalogSource;
    prices: CatalogSource;
    diagnose: typeof readWorkbenchCompatibility;
  },
  reference: unknown,
  current: unknown,
) {
  const base = buildSchema.safeParse(current).data;
  if (!base) return;
  const result = await readRecommendationImport(
    source,
    reference,
    base,
    prices,
  );
  if (!result) return;
  const { items } = recommendationChanges(base, result.command.items);
  const report = await diagnose({ ...base, items });
  if (!report) return;
  if (!report.summary.conflicts) return result;
  return {
    ...result,
    impact: {
      ...result.impact,
      compatibility: "conflict" as const,
      conflicts: conflictDescriptions(report),
    },
  };
}

export async function importRecommendation(
  store: ReturnType<typeof openBuildStore>,
  context: Context,
  read: (base: Build) => ReturnType<typeof readRecommendationImport>,
  valid?: () => boolean,
) {
  const base = store.getSnapshot().build;
  const prepared = await read(base).catch(() => undefined);
  if (!prepared) return { status: "unavailable" } as const;

  const edit = store.editor({
    ...context,
    assess: (before, after) => ({
      ...prepared.impact,
      ...context.assess?.(before, after),
    }),
  });
  const result = await edit(prepared.command, base, false, valid);
  if (result.status !== "confirmation") return result;
  return {
    ...result,
    removed: prepared.removed,
    labels: prepared.labels,
    async decide(decision: "cancel" | "confirm") {
      if (decision === "confirm") {
        const latest = await read(base).catch(() => undefined);
        if (!sameSnapshot(latest, prepared))
          return { status: "stale", build: store.getSnapshot().build } as const;
      }
      return result.decide(decision);
    },
  };
}

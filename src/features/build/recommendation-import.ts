import { z } from "zod";
import { evaluateTowers } from "@/features/catalog/availability";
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
import { recommendationChanges, recommendationSchema } from "./schemas";
import { recordSchema } from "./stored-record";
import type { Context } from "./coordination";
import type { openBuildStore } from "./local-store";
import type { Build, BuildItem } from "./schemas";
import type { AvailableTower } from "@/features/catalog/availability";
import type { CatalogSource } from "@/features/catalog/read";

const importBaseSchema = recordSchema.partial({ updatedAt: true });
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

function retainedChoice(base: Build, part: AvailableTower["items"][number]) {
  const prior = base.items.find(
    (item) =>
      item.modelId === part.model.id &&
      item.quantity === part.quantity &&
      item.kind === "component",
  );
  if (!prior) return;
  if (prior.mode === "reuse") return { item: prior, cost: 0 };
  const offer = part.offers.find((o) => o.id === prior.offerId);
  if (offer) return { item: prior, cost: offer.pixCents };
}

function resolveParts(
  tower: AvailableTower,
  reference: Reference,
  base: Build,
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
    const retained = retainedChoice(base, part);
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
  const result = evaluateTowers(catalog, profile, now);
  if (result.status !== "available") return;
  const tower = result.towers.find(
    (t) => t.id === origin.id && t.revision === origin.revision,
  );
  if (!tower || tower.items.length !== items.length) return;
  return resolveParts(tower, reference, base);
}

export async function readRecommendationImport(
  source: CatalogSource,
  input: unknown,
  current: unknown,
  prices: CatalogSource,
) {
  const base = importBaseSchema.parse(current);
  const reference = recommendationReferenceSchema.parse(input);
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
    resolved.total !== reference.confirmedTotalCents ||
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
    impact,
    removed: changes.removed,
    labels,
    unchanged: sameSnapshot(base, importBaseSchema.parse(proposed)),
  };
}

export async function importRecommendation(
  store: ReturnType<typeof openBuildStore>,
  context: Context,
  read: (base: Build) => ReturnType<typeof readRecommendationImport>,
) {
  const base = store.getSnapshot().build;
  const prepared = await read(base).catch(() => undefined);
  if (!prepared) return { status: "unavailable" } as const;
  if (prepared.unchanged) return { status: "unchanged", build: base } as const;
  const edit = store.editor({
    ...context,
    assess: (before, after) => ({
      ...prepared.impact,
      ...context.assess?.(before, after),
    }),
  });
  const result = await edit(prepared.command, base);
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

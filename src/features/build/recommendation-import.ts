import { z } from "zod";
import { evaluateTowers, indexOffers } from "@/features/catalog/availability";
import { readCatalog } from "@/features/catalog/read";
import { recommendationReferenceSchema } from "@/features/catalog/recommendation-reference";
import { profileKey } from "@/features/catalog/schemas";
import { sameSnapshot } from "./coordination";
import { slotFor } from "./operations";
import { partChoiceSchema } from "./part-selection";
import { priceComparison } from "./pricing";
import {
  buildSchema,
  recommendationChanges,
  recommendationSchema,
} from "./schemas";
import { recordSchema } from "./stored-record";
import {
  conflictDescriptions,
  uncertainRequirements,
} from "./workbench-diagnosis";
import type { readWorkbenchCompatibility } from "./actions";
import type { PartExchange } from "./build-impact";
import type { Context } from "./coordination";
import type { openBuildStore } from "./local-store";
import type { Choice } from "./part-selection";
import type { Build, BuildItem } from "./schemas";
import type { AvailableTower } from "@/features/catalog/availability";
import type { CatalogSource } from "@/features/catalog/read";

const importInputSchema = z.strictObject({
  base: recordSchema.partial({ updatedAt: true }),
  reference: recommendationReferenceSchema.extend({
    choice: partChoiceSchema.optional(),
  }),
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
  choice?: Choice,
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
  const replacement =
    choice && exchangePart(tower, reference, choice, resolvedItems);
  if (choice && !replacement) return;
  const previousCents = reference.confirmedTotalCents;
  return {
    items: resolvedItems,
    replacement,
    expectedCost,
    quoteChange:
      total === previousCents
        ? undefined
        : { previousCents, currentCents: total },
  };
}

function includedPosition(reference: Reference, { role, quantity }: Choice) {
  if (quantity !== 1 || (role !== "graphics" && role !== "cooling"))
    return false;
  return (
    reference.items.some((part) => part.included.includes(role)) &&
    !reference.items.some((part) => part.role === role)
  );
}
function exchangePart(
  tower: AvailableTower,
  reference: Reference,
  choice: Choice,
  items: BuildItem[],
) {
  const { target, id, quantity, role, offerId } = choice;
  if (items.some((item) => item.modelId === id)) return;
  const next = {
    modelId: id,
    quantity,
    kind: "component",
    mode: "buy",
    offerId,
  } as const;
  if (!target) {
    if (!includedPosition(reference, choice)) return;
    items.push(next);
    return { previousCents: 0 };
  }
  const index = items.findIndex((row) => row.modelId === target);
  const part = tower.items.find((row) => row.model.id === target);
  if (
    !part ||
    index < 0 ||
    part.model.role !== role ||
    part.quantity !== quantity
  )
    return;
  const selected = reference.items.find((row) => row.modelId === target);
  const offer = part.offers.find((row) => row.id === selected?.offerId);
  if (!offer) return;
  items[index] = next;
  return { from: part.model.name, previousCents: offer.pixCents };
}
function exchangeCost(
  lines: NonNullable<Awaited<ReturnType<typeof priceComparison>>["lines"]>,
  choice: Choice,
  replacement: NonNullable<ReturnType<typeof exchangePart>>,
): PartExchange | undefined {
  const row = lines.find((line) => line.modelId === choice.id);
  if (
    !row?.position ||
    !row.name ||
    slotFor(row.position) !== choice.role ||
    row.status === "archived"
  )
    return;
  return { ...replacement, to: row.name, nextCents: row.offer?.pixCents };
}
function importPreview(
  { impact, lines, labels }: Awaited<ReturnType<typeof priceComparison>>,
  choice: Choice | undefined,
  replacement: ReturnType<typeof exchangePart>,
) {
  if (!impact.pc || !lines) return;
  const cost = impact.pc.knownCents;
  if (!choice) {
    if (impact.pc.status !== "total") return;
    return { impact, labels, cost };
  }
  if (!replacement) return;
  const exchange = exchangeCost(lines, choice, replacement);
  if (!exchange) return;
  const differenceCents =
    exchange.nextCents === undefined
      ? undefined
      : exchange.nextCents - exchange.previousCents;
  return {
    impact: { ...impact, exchange, differenceCents },
    labels,
    cost,
    selections: lines.map((line) => line.offer?.selection),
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
  const { choice } = reference;
  const { origin, profile, budgetCents } = reference;
  const resolved = await resolveRecommendation(source, reference, base, choice);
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
  const comparison = await priceComparison(prices, base, proposed);
  const preview = importPreview(comparison, choice, resolved.replacement);
  if (!preview) return;
  const { cost, impact, ...details } = preview;
  const command = {
    type: "import",
    ...(choice && { exchange: true as const }),
    ...recommendation,
    confirm: confirm || cost > budgetCents || cost !== resolved.expectedCost,
  } as const;
  return {
    command,
    impact: { ...impact, quoteChange: resolved.quoteChange },
    ...details,
    removed: changes.removed,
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
  if (result.impact.exchange)
    result.impact.exchange.uncertainties = uncertainRequirements(report);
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

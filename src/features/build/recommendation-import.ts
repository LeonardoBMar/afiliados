import { z } from "zod";
import {
  indexOffers,
  reviewedConfigurations,
} from "@/features/catalog/availability";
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
import type { ImportCommand } from "./operations";
import type { Choice } from "./part-selection";
import type { Build, BuildItem } from "./schemas";
import type { CatalogSource } from "@/features/catalog/read";
import type { Catalog, Model } from "@/features/catalog/schemas";

const importInputSchema = z.strictObject({
  base: recordSchema.partial({ updatedAt: true }),
  reference: recommendationReferenceSchema.extend({
    choice: partChoiceSchema.optional(),
  }),
});
type Recommendation = NonNullable<
  Awaited<ReturnType<typeof readRecommendationImport>>
>;
type PreparedImport = Omit<Recommendation, "command"> & {
  command: ImportCommand;
};
type Reference = z.infer<typeof recommendationReferenceSchema>;
function samePart(model: Model, expected: Reference["items"][number]) {
  return (
    expected.role === model.role &&
    expected.unitsPerKit === model.unitsPerKit &&
    expected.included.length === model.included.length &&
    model.included.every((role) => expected.included.includes(role))
  );
}

function retainedChoice(
  base: Build,
  part: Reference["items"][number],
  select: ReturnType<typeof indexOffers>,
) {
  const prior = base.items.find(
    (item) =>
      item.modelId === part.modelId &&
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

function reviewedTower(catalog: Catalog, reference: Reference) {
  const { origin, profile, items } = reference;
  const tower = reviewedConfigurations(catalog).find(
    (t) => t.id === origin.id && t.revision === origin.revision,
  );
  if (
    !tower ||
    tower.items.length !== items.length ||
    !tower.profiles.some((entry) => profileKey(entry) === profileKey(profile))
  )
    return;
  return tower;
}
function resolveParts(
  catalog: Catalog,
  reference: Reference,
  base: Build,
  now: number,
) {
  const tower = reviewedTower(catalog, reference);
  if (!tower) return;
  const { items } = reference;
  const select = indexOffers(catalog, now);
  const parts = [];
  for (const { modelId, quantity } of tower.items) {
    const expected = items.find(
      (item) => item.modelId === modelId && item.quantity === quantity,
    );
    if (!expected) return;
    const model = catalog.models.find(
      (m) => m.id === modelId && samePart(m, expected),
    );
    if (!model) return;
    const selected = select(modelId, quantity, expected.offerId).offers.find(
      (o) => o.id === expected.offerId,
    );
    const retained = retainedChoice(base, expected, select);
    const item: BuildItem = retained?.item ?? {
      modelId,
      quantity,
      mode: "buy",
      kind: "component",
      offerId: expected.offerId,
    };
    parts.push({
      model,
      selected,
      item,
      cost: retained?.cost ?? selected?.pixCents,
    });
  }
  return parts;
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
  const parts = resolveParts(catalog, reference, base, now);
  if (
    !parts ||
    parts.some((part) => !part.selected && part.model.id !== choice?.target)
  )
    return;
  const total = parts.reduce(
    (sum, part) => sum + (part.selected?.pixCents ?? 0),
    0,
  );
  const expectedCost = parts.reduce((sum, part) => sum + (part.cost ?? 0), 0);
  if (!Number.isSafeInteger(total) || !Number.isSafeInteger(expectedCost))
    return;
  const resolvedItems = parts.map((part) => part.item);
  const replacement =
    choice && exchangePart(parts, reference, choice, resolvedItems);
  if (choice && !replacement) return;
  const previousCents = reference.confirmedTotalCents;
  const changed =
    total !== previousCents && parts.every((part) => part.selected);
  return {
    items: resolvedItems,
    replacement,
    expectedCost,
    quoteChange: changed ? { previousCents, currentCents: total } : undefined,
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
  parts: NonNullable<ReturnType<typeof resolveParts>>,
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
  const part = parts[index];
  if (!part || part.model.role !== role || part.item.quantity !== quantity)
    return;
  items[index] = next;
  return { from: part.model.name, previousCents: part.selected?.pixCents };
}
type Comparison = Awaited<ReturnType<typeof priceComparison>>;
function exchangeCost(
  lines: NonNullable<Comparison["lines"]>,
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
  return {
    ...replacement,
    to: row.name,
    nextCents: row.mode === "reuse" ? 0 : row.offer?.pixCents,
  };
}
function importPreview(
  { impact, lines, labels, retained }: Comparison,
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
  exchange.retained = !!retained;
  exchange.differenceCents =
    exchange.nextCents === undefined || exchange.previousCents === undefined
      ? undefined
      : exchange.nextCents - exchange.previousCents;
  return {
    impact: { ...impact, exchange },
    labels,
    cost,
    flags: { exchange: true as const },
    selections: lines.map((line) => line.offer?.selection),
  };
}
function requiresConfirmation(
  base: Build,
  reference: Reference,
  changes: ReturnType<typeof recommendationChanges>,
) {
  return (
    changes.hasComponents &&
    (changes.compositionChanged || changesPreferences(base, reference))
  );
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
    requiresConfirmation(base, reference, changes);
  const proposed = { ...base, ...recommendation, items: changes.items };
  const comparison = await priceComparison(
    prices,
    base,
    proposed,
    changes.compositionChanged ? undefined : choice?.id,
  );
  const retained = comparison.retained;
  if (retained)
    recommendation.items = recommendation.items.map((item) =>
      item.modelId === retained.modelId ? retained : item,
    );
  const preview = importPreview(comparison, choice, resolved.replacement);
  if (!preview) return;
  const { cost, impact, flags, ...details } = preview;
  const command = {
    type: "import",
    ...flags,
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
  return diagnoseImport(diagnose, { ...base, items }, result);
}

export async function diagnoseImport(
  diagnose: typeof readWorkbenchCompatibility,
  proposed: Build,
  result: PreparedImport,
) {
  const report = await diagnose(proposed);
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
  read: (base: Build) => Promise<PreparedImport | undefined>,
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

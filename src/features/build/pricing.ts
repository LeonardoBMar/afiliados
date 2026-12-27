import { z } from "zod";
import {
  comparableBenchmark,
  indexOffers,
  reviewedConfigurations,
} from "@/features/catalog/availability";
import { validateCatalogReferences } from "@/features/catalog/catalog-integrity";
import { presentOffer } from "@/features/catalog/present-offer";
import {
  configurationSchema,
  coolingTypeSchema,
  coversRequiredRoles,
  modelSchema,
  offerSchema,
  offerSelectionSchema,
  peripheralCategorySchema,
  profileKey,
  providedRoles,
  reviewConditionsSchema,
  validateConfigurations,
} from "@/features/catalog/schemas";
import { storeSchema, validateSellers } from "@/features/catalog/sellers";
import { modelsRequestSchema } from "@/features/catalog/slices";
import { hasUniqueValues } from "@/lib/unique-values";
import { buildPosition } from "./position";
import { buildSchema } from "./schemas";
import type { Context } from "./coordination";
import type { BuildImpact } from "./operations";
import type { Build, BuildItem } from "./schemas";
import type { CatalogSource } from "@/features/catalog/read";

const identity = modelSchema.pick({ id: true, name: true }).extend({
  status: z.enum(["published", "archived"]),
  thumbnail: z
    .string()
    .regex(/^\/radar\/[a-z]+\.webp$/)
    .optional(),
});
const sliceSchema = z
  .strictObject({
    configurations: z.array(configurationSchema).default([]),
    originalItems: configurationSchema.shape.items.optional(),
    models: z.array(
      z.discriminatedUnion("kind", [
        identity
          .extend({
            kind: z.literal("component"),
            role: modelSchema.shape.role,
            ...reviewConditionsSchema.shape,
            subcategory: coolingTypeSchema.optional(),
          })
          .refine(
            (model) =>
              (model.role === "cooling") === (model.subcategory !== undefined),
          ),
        identity.extend({
          kind: z.literal("peripheral"),
          category: peripheralCategorySchema.optional(),
        }),
        identity.extend({ kind: z.literal("accessory") }),
      ]),
    ),
    stores: z.array(storeSchema),
    offers: z.array(offerSchema),
  })
  .superRefine(validateCatalogReferences)
  .superRefine(validateSellers)
  .superRefine(({ models, configurations }, ctx) =>
    validateConfigurations(
      {
        models: models.filter((model) => model.kind === "component"),
        configurations,
      },
      ctx,
    ),
  );
type Slice = z.infer<typeof sliceSchema>;

async function fetchModels(
  source: CatalogSource,
  items: BuildItem[],
  origin?: Build["origin"],
) {
  const request = modelsRequestSchema.parse({
    kind: "models",
    ...(origin && { origin }),
    modelIds: items.map((item) => item.modelId),
  });
  let response: unknown;
  try {
    response = await source.load(request);
  } catch {
    return;
  }
  const parsed = sliceSchema.safeParse(response);
  const now = z.date().safeParse(source.clock());
  if (!parsed.success || !now.success) return;
  const kinds = new Map(items.map((item) => [item.modelId, item.kind]));
  if (parsed.data.models.some((model) => kinds.get(model.id) !== model.kind))
    return;
  return { catalog: parsed.data, now: now.data.getTime() };
}

const priorSchema = z
  .array(
    z.strictObject({
      modelId: modelSchema.shape.id,
      selection: offerSelectionSchema.nullable(),
    }),
  )
  .refine((rows) => hasUniqueValues(rows.map((row) => row.modelId)));
type DisplayOffer = ReturnType<typeof presentOffer>["offer"] & {
  selection: string;
};
type Line = BuildItem & {
  category?: z.infer<typeof peripheralCategorySchema>;
  name?: string;
  thumbnail?: string;
  position?: ReturnType<Context["modelFor"]>;
  status:
    | "unpriced"
    | "missing"
    | "archived"
    | "owned"
    | "no-offer"
    | "selection-unavailable"
    | "changed"
    | "priced";
  reference?: DisplayOffer;
  offer?: DisplayOffer;
  alternatives: DisplayOffer[];
};

function describeModel(
  model: Slice["models"][number],
): Pick<Line, "name" | "thumbnail" | "position" | "category"> {
  const { name, thumbnail, kind } = model;
  const position =
    kind === "component"
      ? buildPosition(kind, model.role, model.subcategory)
      : buildPosition(kind);
  return {
    name,
    thumbnail,
    position,
    ...(model.kind === "peripheral" && model.category
      ? { category: model.category }
      : {}),
  };
}

function createPricing({ models, offers, stores }: Slice, now: number) {
  const byId = new Map(models.map((model) => [model.id, model]));
  const names = new Map(stores.map((store) => [store.id, store.name]));
  const select = indexOffers({ offers, stores }, now);
  function buy(
    row: Extract<BuildItem, { mode: "buy" }> & ReturnType<typeof describeModel>,
    model: Slice["models"][number],
    previous?: string | null,
  ): Line {
    const ranked = select(row.modelId, row.quantity, row.offerId).offers;
    function visible(entry: (typeof ranked)[number]) {
      const store = names.get(entry.storeId);
      if (!store) throw new Error("Loja ausente no catálogo.");
      const { offer, selection } = presentOffer(model, entry, store);
      return { ...offer, selection };
    }
    const choices = ranked.map(visible);
    const reference = choices[0];
    if (previous === null)
      return {
        ...row,
        status: "selection-unavailable",
        reference,
        alternatives: choices,
      };
    const offer = row.offerId
      ? choices.find((entry) => entry.id === row.offerId)
      : reference;
    if (!offer)
      return {
        ...row,
        status: row.offerId ? "selection-unavailable" : "no-offer",
        reference,
        alternatives: choices,
      };

    return {
      ...row,
      reference,
      offer,
      alternatives: choices.filter((entry) => entry !== offer),
      status: previous && previous !== offer.selection ? "changed" : "priced",
    };
  }
  return (build: Build, prior?: ReadonlyMap<string, string | null>) => {
    const roles: string[] = [];
    const items = build.items.map((item): Line => {
      const model = byId.get(item.modelId);
      if (!model) return { ...item, status: "missing", alternatives: [] };
      if (model.kind === "component") roles.push(...providedRoles(model));
      const row = { ...item, ...describeModel(model) };
      if (model.status === "archived")
        return { ...row, status: "archived", alternatives: [] };
      if (row.mode === "reuse")
        return { ...row, status: "owned", alternatives: [] };
      return buy(row, model, prior?.get(item.modelId));
    });
    return summarize(items, coversRequiredRoles(roles), build.budgetCents);
  };
}

function subtotal(items: Line[], complete = true) {
  let knownCents = 0;
  let pending = 0;
  for (const row of items) {
    if (row.mode === "reuse") continue;
    if (row.status === "priced" && row.offer) knownCents += row.offer.pixCents;
    else pending++;
  }
  const pricedStatus = pending || !complete ? "subtotal" : "total";
  const status = !items.length ? "empty" : pricedStatus;
  return { status, knownCents, pending } as const;
}

function reviewBuild(build: Build, slice: Slice) {
  const quantities = new Map(
    build.items
      .filter((part) => part.kind === "component")
      .map((part) => [part.modelId, part.quantity]),
  );
  function sameParts(items: NonNullable<Slice["originalItems"]>) {
    return (
      items.length === quantities.size &&
      items.every((part) => quantities.get(part.modelId) === part.quantity)
    );
  }
  const key = build.profile && profileKey(build.profile);
  const matches = reviewedConfigurations(slice).filter(
    (tower) =>
      sameParts(tower.items) &&
      (!key || tower.profiles.some((entry) => profileKey(entry) === key)),
  );
  return {
    personalized: Boolean(
      build.origin && slice.originalItems && !sameParts(slice.originalItems),
    ),
    evidence: currentEvidence(
      matches.length === 1 ? matches[0] : undefined,
      key,
    ),
  };
}

function currentEvidence(
  tower: Slice["configurations"][number] | undefined,
  key?: string,
) {
  if (!tower) return;
  const profile = tower.profiles.find((entry) => profileKey(entry) === key);
  const benchmark = comparableBenchmark(tower, profile);
  return {
    id: tower.id,
    revision: tower.revision,
    hasProfile: !!profile,
    name: tower.name,
    hasBenchmark: Boolean(benchmark),
    benchmark: benchmark && {
      fps: benchmark.fps,
      preset: benchmark.preset,
      simulated: benchmark.simulated,
    },
  };
}

export async function readBuildPrices(
  source: CatalogSource,
  input: unknown,
  previous: unknown = [],
) {
  const parsed = buildSchema.safeParse(input);
  const priorInput = priorSchema.safeParse(previous);
  if (!parsed.success || !priorInput.success)
    throw new Error("Dados inválidos para a consulta de preços.");
  const build = parsed.data;
  const prior = new Map(
    priorInput.data.map((row) => [row.modelId, row.selection]),
  );
  if (!build.items.length) return { status: "empty" } as const;
  const slice = await fetchModels(source, build.items, build.origin);
  if (!slice) return { status: "unavailable" } as const;
  const result = createPricing(slice.catalog, slice.now)(build, prior);
  if (result.status !== "available") return result;
  return {
    ...result,
    ...reviewBuild(build, slice.catalog),
  };
}

function summarize(items: Line[], complete: boolean, budget?: number) {
  const parts = items.filter((row) => row.kind === "component");
  const pc = subtotal(parts, complete);
  const combined = subtotal(items, pc.status !== "subtotal");
  if (!Number.isSafeInteger(combined.knownCents))
    return { status: "unavailable" } as const;
  return {
    status: "available",
    items,
    pc,
    combined,
    peripherals: subtotal(items.filter((row) => row.kind === "peripheral")),
    accessories: subtotal(items.filter((row) => row.kind === "accessory")),
    balanceCents: budget === undefined ? undefined : budget - pc.knownCents,
  } as const;
}

function collectModels(before: Build, after: Build) {
  const models = new Map<string, BuildItem>();
  for (const item of [...before.items, ...after.items]) {
    const existing = models.get(item.modelId);
    if (existing && existing.kind !== item.kind) return;
    models.set(item.modelId, item);
  }

  return models;
}

function samePending(before: Line[], after: Line[]) {
  function pending(rows: Line[]) {
    return rows.filter((row) => row.mode === "buy" && row.status !== "priced");
  }
  const previous = new Map(pending(before).map((row) => [row.modelId, row]));
  const next = pending(after);
  return (
    previous.size === next.length &&
    next.every((row) => {
      const old = previous.get(row.modelId);
      return (
        old?.mode === "buy" &&
        row.mode === "buy" &&
        old.quantity === row.quantity &&
        old.offerId === row.offerId
      );
    })
  );
}

// As duas composições usam o mesmo instante e o mesmo conjunto de ofertas.
export async function readBuildImpact(
  source: CatalogSource,
  current: unknown,
  proposed: unknown,
): Promise<BuildImpact> {
  return (await readBuildComparison(source, current, proposed)).impact;
}

export async function readBuildComparison(
  source: CatalogSource,
  current: unknown,
  proposed: unknown,
) {
  const { impact, labels } = await priceComparison(source, current, proposed);
  return labels ? { impact, labels } : { impact };
}
export async function priceComparison(
  source: CatalogSource,
  current: unknown,
  proposed: unknown,
) {
  const before = buildSchema.safeParse(current).data;
  const after = buildSchema.safeParse(proposed).data;
  if (!before || !after) throw new Error("Montagem inválida.");
  const impact: BuildImpact = { compatibility: "unknown" };
  const models = collectModels(before, after);
  if (!models?.size) return { impact };
  const slice = await fetchModels(source, [...models.values()]);
  if (!slice) return { impact };
  const price = createPricing(slice.catalog, slice.now);
  const next = price(after);
  return {
    lines: next.status === "available" ? next.items : undefined,
    impact: comparePrices(price(before), next),
    labels: slice.catalog.models.map(({ id, name }) => ({ id, name })),
  };
}

function comparePrices(
  previous: ReturnType<typeof summarize>,
  next: ReturnType<typeof summarize>,
): BuildImpact {
  const impact: BuildImpact = { compatibility: "unknown" };
  if (next.status !== "available") return impact;
  if (next.combined.status === "total")
    impact.totalCents = next.combined.knownCents;
  else if (next.combined.status === "subtotal")
    impact.subtotalCents = next.combined.knownCents;
  impact.pc = next.pc;
  if (next.peripherals.status !== "empty")
    impact.peripherals = next.peripherals;
  if (next.accessories.status !== "empty")
    impact.accessories = next.accessories;
  impact.balanceCents = next.balanceCents;
  if (next.balanceCents !== undefined && next.balanceCents < 0)
    impact.overBudgetCents = -next.balanceCents;
  if (
    previous.status === "available" &&
    samePending(previous.items, next.items)
  ) {
    impact.differenceCents =
      next.combined.knownCents - previous.combined.knownCents;
  }
  return impact;
}

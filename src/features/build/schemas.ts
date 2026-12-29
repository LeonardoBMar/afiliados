import { z } from "zod";
import { buildOriginSchema } from "@/features/catalog/recommendation-reference";
import {
  catalogItemSchema,
  centsSchema,
  offerSchema,
  usageProfileSchema,
} from "@/features/catalog/schemas";
import { hasUniqueValues } from "@/lib/unique-values";

const choice = catalogItemSchema.extend({
  kind: z.enum(["component", "peripheral", "accessory"]),
});

export const buildItemSchema = z.discriminatedUnion("mode", [
  choice.extend({
    mode: z.literal("buy"),
    offerId: offerSchema.shape.id.optional(),
  }),
  choice.extend({ mode: z.literal("reuse") }),
]);

export type BuildItem = z.infer<typeof buildItemSchema>;

export const buildSchema = z.strictObject({
  formatVersion: z.literal(1),
  editRevision: z.int().nonnegative(),
  origin: buildOriginSchema.optional(),
  budgetCents: centsSchema.optional(),
  profile: usageProfileSchema.optional(),
  updatedAt: z.iso.datetime({ offset: true }).optional(),
  items: z
    .array(buildItemSchema)
    .refine(
      (items) => hasUniqueValues(items.map((item) => item.modelId)),
      "Use a quantidade do item para repetir um modelo.",
    ),
});

export const recommendationSchema = buildSchema
  .pick({ origin: true, profile: true, budgetCents: true, items: true })
  .required()
  .extend({ items: buildSchema.shape.items.min(1) });
export const desktopRecommendationSchema = recommendationSchema
  .partial({ profile: true, budgetCents: true })
  .extend({ origin: buildOriginSchema.required() });
export type Build = z.infer<typeof buildSchema>;

export function recommendationChanges(build: Build, parts: BuildItem[]) {
  const components = build.items.filter((item) => item.kind === "component");
  const optional = build.items.filter((item) => item.kind !== "component");
  const removed = components.filter(
    (item) =>
      !parts.some(
        (part) =>
          part.modelId === item.modelId && part.quantity === item.quantity,
      ),
  );
  return {
    items: [...parts, ...optional],
    removed,
    hasComponents: components.length > 0,
    compositionChanged:
      removed.length > 0 || components.length !== parts.length,
  };
}

export function countBuildModels(build: Build) {
  return build.items.length;
}

export function restoreComponents(
  currentItems: BuildItem[],
  original: { modelId: string; quantity: number }[],
) {
  const previous = new Map(currentItems.map((item) => [item.modelId, item]));
  return original.map<BuildItem>(({ modelId, quantity }) => {
    const part = { modelId, quantity };
    const current = previous.get(part.modelId);
    return current?.kind === "component" && current.quantity === part.quantity
      ? current
      : { ...part, kind: "component", mode: "buy" };
  });
}

const target = catalogItemSchema.pick({ modelId: true });
export const commandSchema = z
  .discriminatedUnion("type", [
    recommendationSchema.extend({
      type: z.literal("import"),
      confirm: z.boolean(),
      exchange: z.literal(true).optional(),
    }),
    target.extend({ type: z.literal("remove") }),
    z.strictObject({ type: z.literal("clear") }),
    z.strictObject({
      type: z.literal("restore"),
      origin: buildSchema.shape.origin.unwrap(),
      items: buildSchema.shape.items.min(1),
    }),
    z.strictObject({
      type: z.literal("budget"),
      budgetCents: buildSchema.shape.budgetCents,
    }),
    z.strictObject({ type: z.enum(["add", "select"]), item: buildItemSchema }),
    target.extend({ type: z.literal("replace"), item: buildItemSchema }),
    catalogItemSchema.extend({ type: z.literal("quantity") }),
    target.extend({
      type: z.literal("offer"),
      offerId: offerSchema.shape.id.nullable(),
    }),
    target.extend({ type: z.literal("mode"), mode: z.enum(["buy", "reuse"]) }),
  ])
  .or(
    desktopRecommendationSchema.extend({
      type: z.literal("import"),
      confirm: z.literal(true),
      exchange: z.never().optional(),
    }),
  );
export type Command = z.infer<typeof commandSchema>;
export type ImportCommand = Extract<Command, { type: "import" }>;

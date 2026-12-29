import { z } from "zod";
import { hasUniqueValues } from "@/lib/unique-values";
import { buildOriginSchema } from "./recommendation-reference";
import {
  configurationSchema,
  modelSchema,
  profileKey,
  usageProfileSchema,
} from "./schemas";
import type { Catalog, Offer, UsageProfile } from "./schemas";

const byProfile = z.strictObject({
  kind: z.literal("profile"),
  profile: usageProfileSchema,
});
export const towerRequestSchema = z.discriminatedUnion("kind", [
  byProfile,
  configurationSchema.pick({ id: true, revision: true }).extend({
    kind: z.literal("selection"),
    profile: usageProfileSchema,
    modelIds: z.array(modelSchema.shape.id).min(1),
  }),
]);
export const pageRequestSchema = z.strictObject({
  kind: z.literal("page"),
  view: z.enum(["highlights", "all"]),
});
export const productRequestSchema = z.discriminatedUnion("kind", [
  pageRequestSchema,
  z.strictObject({ kind: z.literal("model"), modelId: modelSchema.shape.id }),
]);
export type ProductRequest = z.infer<typeof productRequestSchema>;
export type TowerRequest = z.infer<typeof towerRequestSchema>;
export const modelsRequestSchema = z.strictObject({
  kind: z.literal("models"),
  origin: buildOriginSchema.optional(),
  modelIds: z.array(modelSchema.shape.id).min(1).refine(hasUniqueValues),
});
export const searchRequestSchema = z.strictObject({
  kind: z.literal("search"),
  query: z.string().trim().max(160),
  suggestions: z.boolean(),
  preview: z
    .strictObject({
      item: modelSchema.shape.id,
      revisao: z
        .string()
        .regex(/^[1-9]\d*$/)
        .refine((s) => Number.isSafeInteger(Number(s)))
        .optional(),
    })
    .optional(),
});
export const variantSelectionSchema = z.strictObject({
  originModelId: modelSchema.shape.id,
  modelId: modelSchema.shape.id,
});
export const detailInputSchema = variantSelectionSchema.partial({
  originModelId: true,
});
export const detailRequestSchema = detailInputSchema.extend({
  kind: z.literal("detail"),
});
export type CatalogRequest =
  | z.infer<typeof detailRequestSchema>
  | z.infer<typeof searchRequestSchema>
  | TowerRequest
  | ProductRequest
  | z.infer<typeof modelsRequestSchema>;

export function profileRequest(
  request: UsageProfile & { budgetCents?: number },
): z.infer<typeof byProfile> {
  const profile = { ...request };
  delete profile.budgetCents;
  return { kind: "profile", profile };
}

export function sliceCatalog(catalog: Catalog, input: unknown) {
  const request = towerRequestSchema.parse(input);
  const key = profileKey(request.profile);
  const configurations = catalog.configurations.flatMap((tower) => {
    const original =
      request.kind === "selection" &&
      tower.id === request.id &&
      tower.revision === request.revision;
    if (!original && tower.status !== "published") return [];
    const profiles = tower.profiles.filter(
      (candidate) => profileKey(candidate) === key,
    );
    return original || profiles.length ? [{ ...tower, profiles }] : [];
  });
  const ids = new Set(
    configurations.flatMap((c) => c.items.map((i) => i.modelId)),
  );
  if (request.kind === "selection")
    for (const id of request.modelIds) ids.add(id);
  return {
    ...(catalog.configurations.length && !configurations.length
      ? { noProfileEvidence: true as const }
      : {}),
    configurations,
    ...recordsForModels(catalog, ids),
  };
}

export function recordsForModels<M extends { id: string }, O extends Offer>(
  catalog: { models: M[]; offers: O[]; stores: Catalog["stores"] },
  ids: ReadonlySet<string>,
) {
  const models = catalog.models.filter((m) => ids.has(m.id));
  const offers = catalog.offers.filter((o) => ids.has(o.modelId));
  const stores = new Set(offers.map((o) => o.storeId));
  return {
    models,
    offers,
    stores: catalog.stores.filter((s) => stores.has(s.id)),
  };
}

import { z } from "zod";
import { centsSchema } from "@/lib/brl-budget";
import {
  hasUniqueValues,
  validateCatalogReferences,
} from "./catalog-integrity";
import {
  measurementSchema,
  measurementSourceSchema,
  referenceSchema,
  referenceUrlSchema,
} from "./references";
import {
  sellerIdSchema,
  storeIdSchema,
  storeSchema,
  validateSellers,
} from "./sellers";
import {
  caseSpecsSchema,
  coolingSpecsSchema,
  graphicsSpecsSchema,
  memorySpecsSchema,
  motherboardSpecsSchema,
  powerSupplySpecsSchema,
  processorSpecsSchema,
  storageSpecsSchema,
  technicalSourceSchema,
} from "./specifications";
export { isSimulatedReference, referenceUrlSchema } from "./references";
export { centsSchema };

const text = z.string().trim().min(1);
const positive = z.int().positive();
export const offerDestinationSchema = referenceUrlSchema;
export const overBudgetSchema = z.strictObject({
  status: z.literal("over-budget"),
  minimumCents: centsSchema,
  missingCents: centsSchema,
});
export const unavailableSchema = z.strictObject({
  status: z.literal("unavailable"),
  reason: z.enum([
    "empty-catalog",
    "no-profile-evidence",
    "no-complete-offers",
  ]),
});
export const gameSchema = z.enum(["cs2", "valorant"]);
export const prioritySchema = z.enum(["fluidez", "qualidade"]);
export type Game = z.infer<typeof gameSchema>;
export type Priority = z.infer<typeof prioritySchema>;
export const defaultGamingProfile = {
  game: "cs2",
  priority: "fluidez",
  resolution: "1080p",
} as const;
export const profileSchema = z.strictObject({
  game: gameSchema,
  priority: prioritySchema,
  resolution: z.literal("1080p"),
});
const gamingUsageProfileSchema = profileSchema.extend({
  purpose: z.literal("gaming").optional(),
});
export const studyWorkProfileSchema = z.strictObject({
  purpose: z.literal("study-work"),
  workload: z.enum(["cotidiano", "multitarefa"]),
});
export const usageProfileSchema = z.discriminatedUnion("purpose", [
  gamingUsageProfileSchema,
  studyWorkProfileSchema,
]);
export type UsageProfile = z.infer<typeof usageProfileSchema>;

export function profileKey(profile: UsageProfile) {
  return profile.purpose === "study-work"
    ? JSON.stringify([profile.purpose, profile.workload])
    : JSON.stringify([profile.game, profile.priority, profile.resolution]);
}

export const gamingGuidedRequestSchema = gamingUsageProfileSchema.extend({
  budgetCents: centsSchema,
});
export const guidedRequestSchema = z.discriminatedUnion("purpose", [
  gamingGuidedRequestSchema,
  studyWorkProfileSchema.extend({ budgetCents: centsSchema }),
]);
export type GuidedRequest = z.infer<typeof guidedRequestSchema>;
export type GamingGuidedRequest = z.infer<typeof gamingGuidedRequestSchema>;

export const peripheralCategorySchema = z.enum([
  "mouse",
  "keyboard",
  "monitor",
  "headset",
  "mousepad",
]);
export const otherCategorySchema = z.union([
  peripheralCategorySchema,
  z.enum(["suporte", "computador"]),
]);
const role = z.enum([
  "cpu",
  "motherboard",
  "memory",
  "storage",
  "powerSupply",
  "case",
  "graphics",
  "cooling",
]);
export const coolingTypeSchema = z.enum(["air-cooler", "liquid-cooler", "fan"]);
export const storageTypeSchema = z.enum(["ssd", "hdd"]);
export const modelStatusSchema = z.enum([
  "draft",
  "in-review",
  "published",
  "archived",
]);

export function providedRoles(
  model: Pick<Model, "role" | "included"> & { subcategory?: string },
) {
  if (model.role === "cooling" && model.subcategory === "fan") return [];
  return [model.role, ...model.included];
}

export function coversRequiredRoles(roles: readonly string[]) {
  return role.options.every((required) => roles.includes(required));
}

export const modelSchema = z.strictObject({
  id: text,
  name: text,
  specifications: z
    .strictObject({
      summary: text,
      detail: text.optional(),
    })
    .optional(),
  role,
  unitsPerKit: z.int().min(2).optional(),
  included: z
    .array(z.enum(["graphics", "cooling"]))
    .refine(hasUniqueValues, "Função incluída duplicada")
    .default([]),
});
export type Model = z.infer<typeof modelSchema>;

const modelIdentity = modelSchema.extend({
  brand: text.optional(),
  kitSource: technicalSourceSchema.optional(),
  familyId: text,
  status: modelStatusSchema,
  color: text.optional(),
  hardwareRevision: text.optional(),
});
const catalogModelSchema = z
  .discriminatedUnion("role", [
    modelIdentity.extend({
      role: z.literal("case"),
      technical: caseSpecsSchema.optional(),
    }),
    modelIdentity.extend({
      role: z.literal("motherboard"),
      technical: motherboardSpecsSchema.optional(),
    }),
    modelIdentity.extend({
      role: z.literal("powerSupply"),
      technical: powerSupplySpecsSchema.optional(),
    }),
    modelIdentity.extend({
      role: z.literal("graphics"),
      technical: graphicsSpecsSchema.optional(),
    }),
    modelIdentity.extend({
      role: z.literal("memory"),
      technical: memorySpecsSchema.optional(),
    }),
    modelIdentity.extend({
      role: z.literal("cpu"),
      technical: processorSpecsSchema.prefault({}),
    }),
    modelIdentity.extend({
      role: z.literal("storage"),
      technical: storageSpecsSchema.optional(),
      capacityGb: positive.optional(),
      capacitySource: technicalSourceSchema.optional(),
      subcategory: storageTypeSchema,
    }),
    modelIdentity.extend({
      role: z.literal("cooling"),
      technical: coolingSpecsSchema.optional(),
      subcategory: coolingTypeSchema,
    }),
  ])
  .refine(
    (model) =>
      (model.unitsPerKit === undefined) === (model.kitSource === undefined),
    {
      message: "Informe a quantidade do kit e sua origem juntas",
      path: ["kitSource"],
    },
  )
  .refine(
    (model) =>
      model.role !== "storage" ||
      (model.capacityGb === undefined) === (model.capacitySource === undefined),
    {
      message: "Informe a capacidade e sua origem juntas",
      path: ["capacitySource"],
    },
  )
  .refine(
    (model) =>
      model.role !== "cpu" ||
      (model.technical.cooler.state === "present") ===
        model.included.includes("cooling"),
    {
      message: "A evidência do cooler diverge das funções incluídas",
      path: ["technical", "cooler"],
    },
  );
export function hasValidTechnicalSpecs(
  role: Model["role"],
  technical: unknown,
) {
  const schema = catalogModelSchema.options.find(
    (option) => option.shape.role.value === role,
  )?.shape.technical;
  return schema?.safeParse(technical).success === true;
}

export const catalogItemSchema = z.strictObject({
  modelId: text,
  quantity: positive,
});
const measurementContextSchema = profileSchema.extend({
  configurationId: text,
  revision: positive,
});
const catalogMeasurementSchema = measurementSchema.extend({
  scope: z.enum(["complete-system", "component"]).optional(),
  reviewStatus: z
    .enum(["pending", "validated", "needs-review", "invalidated", "superseded"])
    .optional(),
  sourceKind: measurementSourceSchema.optional(),
  ...measurementContextSchema.partial().shape,
  resolution: text.optional(),
  metric: z
    .enum(["average-fps", "1-percent-low", "minimum-fps", "maximum-fps"])
    .optional(),
});
export const averageFpsSchema = measurementSchema.extend({
  scope: z.literal("complete-system"),
  reviewStatus: z.literal("validated"),
  sourceKind: measurementSourceSchema.exclude(["unverified"]),
  ...measurementContextSchema.shape,
  metric: z.literal("average-fps"),
});

export type AverageFps = z.infer<typeof averageFpsSchema>;
const editorialEvidenceSchema = referenceSchema.extend({
  rank: positive,
  rationale: text,
});
export const evidenceSchema = gamingUsageProfileSchema.extend({
  ...editorialEvidenceSchema.shape,
  preset: text.optional(),
  gameVersion: text.optional(),
  benchmark: averageFpsSchema.optional(),
});
export const studyWorkEvidenceSchema = studyWorkProfileSchema.extend(
  editorialEvidenceSchema.shape,
);
export const usageEvidenceSchema = z.discriminatedUnion("purpose", [
  evidenceSchema,
  studyWorkEvidenceSchema,
]);
const catalogEvidenceSchema = evidenceSchema.extend({
  benchmark: catalogMeasurementSchema.optional(),
});
export const reviewConditionsSchema = modelIdentity.pick({
  included: true,
  unitsPerKit: true,
  hardwareRevision: true,
});
export const configurationSchema = z.strictObject({
  id: text,
  revision: positive,
  name: text,
  status: z.enum(["draft", "published", "archived"]),
  items: z.array(catalogItemSchema),
  conditions: z.record(text, reviewConditionsSchema).optional(),
  profiles: z.array(
    z.discriminatedUnion("purpose", [
      catalogEvidenceSchema,
      studyWorkEvidenceSchema,
    ]),
  ),
});
const currentOfferSchema = catalogItemSchema.extend({
  id: text,
  storeId: storeIdSchema,
  sellerId: sellerIdSchema,
  fulfilledBy: z.enum(["platform", "seller"]),
  url: z.string(),
  affiliate: z.boolean(),
  // Preço total da quantidade anunciada.
  pixCents: centsSchema,
  checkedAt: z.iso.datetime({ offset: true }),
  observationId: text.optional(),
  previousObservationIds: z.array(text).optional(),
  origin: text.optional(),
  confirmedBy: text.optional(),
  sourceExpiresAt: z.iso.datetime({ offset: true }).optional(),
  promotionEndsAt: z.iso.datetime({ offset: true }).optional(),
  active: z.boolean(),
  sellerSuspended: z.boolean().optional(),
  destinationBlocked: z.boolean().optional(),
  inStock: z.boolean(),
  conditional: z.boolean(),
});
export const offerSchema = currentOfferSchema.extend({
  reference: currentOfferSchema
    .pick({
      modelId: true,
      storeId: true,
      sellerId: true,
      quantity: true,
      pixCents: true,
      checkedAt: true,
      conditional: true,
    })
    .optional(),
});
export type Offer = z.infer<typeof offerSchema>;
export const displayOfferSchema = offerSchema
  .pick({
    id: true,
    affiliate: true,
    pixCents: true,
    checkedAt: true,
    fulfilledBy: true,
  })
  .extend({ store: text, seller: text, directSale: z.boolean() });
export const offerSelectionSchema = z.string().regex(/^[\w-]{43}$/);
export const presentedOfferSchema = z.strictObject({
  offer: displayOfferSchema,
  selection: offerSelectionSchema,
  referenceCents: centsSchema.optional(),
});
export type Configuration = z.infer<typeof configurationSchema>;

export const catalogSchema = z
  .strictObject({
    stores: z.array(storeSchema),
    models: z.array(catalogModelSchema),
    configurations: z.array(configurationSchema),
    offers: z.array(offerSchema),
  })
  .superRefine(validateSellers)
  .superRefine(validateCatalogReferences)
  .superRefine(validateConfigurations);

export function validateConfigurations(
  {
    models,
    configurations,
  }: {
    models: (Pick<Model, "id" | "role" | "included"> & {
      subcategory?: string;
    })[];
    configurations: Configuration[];
  },
  ctx: z.RefinementCtx,
) {
  function invalid(path: (string | number)[], message: string) {
    ctx.addIssue({ code: "custom", path, message });
  }

  const byModel = new Map(models.map((m) => [m.id, m]));
  const published = new Set<string>();
  const revisions = new Set<string>();
  configurations.forEach((tower, i) => {
    const path = ["configurations", i];
    const key = JSON.stringify([tower.id, tower.revision]);
    if (revisions.has(key)) invalid(path, "Versão duplicada");
    revisions.add(key);
    const roles = tower.items.flatMap(({ modelId }) => {
      const model = byModel.get(modelId);
      if (!model) {
        invalid(path, "Modelo inexistente");
        return [];
      }
      const included = tower.conditions?.[modelId]?.included ?? [];
      return providedRoles({ ...model, included });
    });
    if (tower.status !== "published") return;
    if (published.has(tower.id)) invalid(path, "Mais de uma versão publicada");
    published.add(tower.id);
    if (
      !hasUniqueValues(tower.items.map((item) => item.modelId)) ||
      !coversRequiredRoles(roles)
    )
      invalid(path, "Torre incompleta ou com modelos duplicados");
    if (!hasUniqueValues(tower.profiles.map(profileKey)))
      invalid(path, "Perfil duplicado");
  });
}
export type Catalog = z.infer<typeof catalogSchema>;
export type Profile = z.infer<typeof profileSchema>;

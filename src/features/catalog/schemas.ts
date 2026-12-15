import { z } from "zod";
import { centsSchema } from "../../lib/brl-budget";

export { centsSchema };

const text = z.string().trim().min(1);
const positive = z.int().positive();
const url = z.url({ protocol: /^https?$/ });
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
export const profileSchema = z.strictObject({
  game: gameSchema,
  priority: prioritySchema,
  resolution: z.literal("1080p"),
});

export function profileKey({
  game,
  priority,
  resolution,
}: z.infer<typeof profileSchema>) {
  return JSON.stringify([game, priority, resolution]);
}

export const guidedRequestSchema = profileSchema.extend({
  budgetCents: centsSchema,
});
export type GuidedRequest = z.infer<typeof guidedRequestSchema>;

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
function unique(values: string[]) {
  return new Set(values).size === values.length;
}
export const modelSchema = z.strictObject({
  id: text,
  name: text,
  role,
  unitsPerKit: z.int().min(2).optional(),
  included: z
    .array(z.enum(["graphics", "cooling"]))
    .refine(unique, "Função incluída duplicada")
    .default([]),
});
const itemSchema = z.strictObject({ modelId: text, quantity: positive });
const measurementSchema = z.strictObject({
  fps: z.number().positive(),
  preset: text,
  source: url,
});
const catalogMeasurementSchema = measurementSchema.extend({
  metric: z
    .enum(["average-fps", "1-percent-low", "minimum-fps", "maximum-fps"])
    .optional(),
});
const averageFpsSchema = measurementSchema.extend({
  metric: z.literal("average-fps"),
});

export const evidenceSchema = profileSchema.extend({
  rank: positive,
  rationale: text,
  source: url,
  // A medição herda jogo, resolução e versão da torre desta associação.
  benchmark: averageFpsSchema.optional(),
});
const catalogEvidenceSchema = evidenceSchema.extend({
  benchmark: catalogMeasurementSchema.optional(),
});
export const configurationSchema = z.strictObject({
  id: text,
  revision: positive,
  name: text,
  status: z.enum(["draft", "published", "archived"]),
  items: z.array(itemSchema),
  profiles: z.array(catalogEvidenceSchema),
});
export const offerSchema = itemSchema.extend({
  id: text,
  storeId: text,
  url,
  affiliate: z.boolean(),
  // Preço total da quantidade anunciada.
  pixCents: centsSchema,
  checkedAt: z.iso.datetime({ offset: true }),
  active: z.boolean(),
  inStock: z.boolean(),
  conditional: z.boolean(),
});
export type Offer = z.infer<typeof offerSchema>;
export type Configuration = z.infer<typeof configurationSchema>;

export const catalogSchema = z
  .strictObject({
    stores: z.array(z.strictObject({ id: text, name: text })),
    models: z.array(modelSchema),
    configurations: z.array(configurationSchema),
    offers: z.array(offerSchema),
  })
  .superRefine(({ stores, models, configurations, offers }, ctx) => {
    function invalid(path: (string | number)[], message: string) {
      ctx.addIssue({ code: "custom", path, message });
    }
    for (const [name, records] of Object.entries({ stores, models, offers })) {
      if (!unique(records.map((row) => row.id)))
        invalid([name], "Identificador duplicado");
    }
    const storeIds = new Set(stores.map((s) => s.id));
    const byModel = new Map(models.map((m) => [m.id, m]));
    offers.forEach((offer, i) => {
      if (!storeIds.has(offer.storeId) || !byModel.has(offer.modelId))
        invalid(["offers", i], "Loja ou modelo inexistente");
    });
    const published = new Set<string>();
    const revisions = new Set<string>();
    configurations.forEach((tower, i) => {
      const path = ["configurations", i];
      const key = JSON.stringify([tower.id, tower.revision]);
      if (revisions.has(key)) invalid(path, "Versão duplicada");
      revisions.add(key);
      const roles: string[] = [];
      for (const item of tower.items) {
        const model = byModel.get(item.modelId);
        if (!model) invalid(path, "Modelo inexistente");
        else roles.push(model.role, ...model.included);
      }
      if (tower.status !== "published") return;
      if (published.has(tower.id))
        invalid(path, "Mais de uma versão publicada");
      published.add(tower.id);
      if (
        !unique(tower.items.map((item) => item.modelId)) ||
        !role.options.every((r) => roles.includes(r))
      )
        invalid(path, "Torre incompleta ou com modelos duplicados");
      if (!unique(tower.profiles.map(profileKey)))
        invalid(path, "Perfil duplicado");
    });
  });
export type Catalog = z.infer<typeof catalogSchema>;
export type Profile = z.infer<typeof profileSchema>;

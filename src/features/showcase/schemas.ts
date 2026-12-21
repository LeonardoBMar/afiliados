import { z } from "zod";
import {
  centsSchema,
  configurationSchema,
  evidenceSchema,
  modelSchema,
  overBudgetSchema,
  profileSchema,
  unavailableSchema,
} from "@/features/catalog/schemas";

export const showcaseFiltersSchema = profileSchema.extend({
  budgetCents: centsSchema.optional(),
});
export type ShowcaseFilters = z.infer<typeof showcaseFiltersSchema>;
const illustrationSchema = z.enum(["essencial", "equilibrada", "desempenho"]);
export type TowerIllustration = z.infer<typeof illustrationSchema>;
const item = z.strictObject({
  model: modelSchema,
  quantity: z.int().positive(),
});
const cardSchema = configurationSchema
  .pick({ id: true, revision: true, name: true })
  .extend({
    label: z.enum([
      "Configuração disponível",
      "Essencial",
      "Equilibrada",
      "Desempenho",
    ]),
    profile: evidenceSchema,
    totalCents: centsSchema,
    illustration: illustrationSchema.optional(),
    items: z.array(item).min(1),
  });
const otherResults = [
  z.strictObject({ status: z.literal("empty") }),
  unavailableSchema,
  overBudgetSchema,
] as const;
const available = z.strictObject({
  status: z.literal("available"),
  cards: z.array(cardSchema).min(1).max(3),
});
export const showcaseSchema = z.discriminatedUnion("status", [
  ...otherResults,
  available,
]);
const pricedCard = cardSchema.extend({
  items: z.array(item.extend({ subtotalCents: centsSchema })).min(1),
});
export const pricedShowcaseSchema = z.discriminatedUnion("status", [
  ...otherResults,
  available.extend({ cards: z.array(pricedCard).min(1).max(3) }),
]);
export type Showcase = z.infer<typeof showcaseSchema>;

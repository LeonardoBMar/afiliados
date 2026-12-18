import { z } from "zod";
import {
  profileSchema,
  centsSchema,
  overBudgetSchema,
  unavailableSchema,
  modelSchema,
  configurationSchema,
  evidenceSchema,
} from "../catalog/schemas";

export const showcaseFiltersSchema = profileSchema.extend({
  budgetCents: centsSchema.optional(),
});
export type ShowcaseFilters = z.infer<typeof showcaseFiltersSchema>;
const illustrationSchema = z.enum(["essencial", "equilibrada", "desempenho"]);
export type TowerIllustration = z.infer<typeof illustrationSchema>;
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
    items: z
      .array(
        z.strictObject({
          model: modelSchema,
          quantity: z.int().positive(),
          subtotalCents: centsSchema,
        }),
      )
      .min(1),
  });
export const showcaseSchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("empty") }),
  unavailableSchema,
  overBudgetSchema,
  z.strictObject({
    status: z.literal("available"),
    cards: z.array(cardSchema).min(1).max(3),
  }),
]);
export type Showcase = z.infer<typeof showcaseSchema>;

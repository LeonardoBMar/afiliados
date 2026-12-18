import { z } from "zod";
import { hasUniqueValues } from "../catalog/catalog-integrity";
import {
  centsSchema,
  configurationSchema,
  offerSchema,
  usageProfileSchema,
} from "../catalog/schemas";

const choice = configurationSchema.shape.items.element.extend({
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
  origin: configurationSchema.pick({ id: true, revision: true }).optional(),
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

export type Build = z.infer<typeof buildSchema>;

export function countBuildModels(build: Build) {
  return build.items.length;
}

import { z } from "zod";
import { detailScenarioSchema } from "@/features/catalog/detail-scenario";
import {
  offerChangeSchema,
  productChoiceSchema,
} from "@/features/catalog/offer-exit";
import {
  displayOfferSchema,
  offerSchema,
  offerSelectionSchema,
} from "@/features/catalog/schemas";

const choiceSchema = productChoiceSchema.extend({
  quantity: offerSchema.shape.quantity,
  selection: offerSelectionSchema,
});
export const exitRequestSchema = choiceSchema.extend({
  scenario: detailScenarioSchema,
});
export type WorkbenchExitChoice = z.infer<typeof exitRequestSchema>;
export const workbenchExitResponseSchema = z.discriminatedUnion("status", [
  choiceSchema.extend({
    status: z.literal("confirmed"),
    affiliate: z.boolean(),
  }),
  z.strictObject({
    status: z.literal("changed"),
    reason: offerChangeSchema,
    selection: offerSelectionSchema,
    offer: displayOfferSchema,
  }),
  z.strictObject({
    status: z.enum(["unavailable", "failure", "invalid-input"]),
  }),
]);

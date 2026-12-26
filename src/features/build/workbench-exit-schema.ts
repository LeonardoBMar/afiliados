import { z } from "zod";
import { offerChangeSchema } from "@/features/catalog/offer-change";
import {
  catalogItemSchema,
  displayOfferSchema,
  offerSelectionSchema,
} from "@/features/catalog/schemas";

const exactId = z
  .string()
  .min(1)
  .refine((value) => value === value.trim());
const choiceSchema = catalogItemSchema.extend({
  modelId: exactId,
  offerId: exactId,
  selection: offerSelectionSchema,
});
export type WorkbenchExitChoice = z.infer<typeof choiceSchema> & {
  scenario?: string;
};
export const workbenchExitResponseSchema = z.discriminatedUnion("status", [
  choiceSchema.extend({
    status: z.literal("confirmed"),
    affiliate: z.boolean(),
  }),
  z.strictObject({
    status: z.literal("changed"),
    reason: offerChangeSchema,
    offer: displayOfferSchema,
  }),
  z.strictObject({
    status: z.enum(["unavailable", "failure", "invalid-input"]),
  }),
]);

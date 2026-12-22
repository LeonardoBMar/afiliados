import { z } from "zod";
import { offerChangeSchema } from "@/features/catalog/offer-change";

export const productExitDestination = "/produto/saida-simulada";
export const exitResponseSchema = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("confirmed"),
    modelId: z.string(),
    offerId: z.string(),
    affiliate: z.boolean(),
    destination: z.literal(productExitDestination),
  }),
  z.strictObject({ status: z.literal("changed"), reason: offerChangeSchema }),
  z.strictObject({
    status: z.enum(["unavailable", "failure", "invalid-input"]),
  }),
]);
export type ExitResponse = z.infer<typeof exitResponseSchema>;
export function reviewedScenario(scenario?: string) {
  return scenario?.replace(/^troca-/, "atual-");
}

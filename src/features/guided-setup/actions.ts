"use server";
import { isDevelopment } from "@/lib/env/server";
import { validateGuidedChoices } from "./reconfirmation/reconfirmation";
import { guidedReconfirmationInputSchema } from "./reconfirmation/reconfirmation-schemas";
import { guidedQuoteStore } from "./reconfirmation/reconfirmation.server";

const alternativeSchema = guidedReconfirmationInputSchema.omit({
  targetPartId: true,
});
type TemporaryPart = {
  modelId: string;
  quantity: number;
  offerId: string;
  kind: "component";
  mode: "buy";
};
type Reference = {
  origin: { id: string; revision: number };
  items: TemporaryPart[];
};
export async function readGuidedParts(
  value: unknown,
): Promise<Reference | undefined> {
  if (!isDevelopment) return;
  const input = alternativeSchema.safeParse(value).data;
  if (!input) return;
  const prior = guidedQuoteStore.recover(input, input.revisionToken);
  if (!prior) return;
  try {
    const { id, revision } = prior.tower;
    const selected = validateGuidedChoices(input, prior.tower);
    return {
      origin: { id, revision },
      items: selected.map(({ partId, offer }) => ({
        modelId: partId,
        quantity: offer.quantity,
        offerId: offer.id,
        kind: "component",
        mode: "buy",
      })),
    };
  } catch {
    return;
  }
}

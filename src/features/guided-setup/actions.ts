"use server";
import { recommendationReferenceSchema } from "@/features/catalog/recommendation-reference";
import { isDevelopment } from "@/lib/env/server";
import { validateGuidedChoices } from "./reconfirmation/reconfirmation";
import { guidedReconfirmationInputSchema } from "./reconfirmation/reconfirmation-schemas";
import { guidedQuoteStore } from "./reconfirmation/reconfirmation.server";
import { partsRequest } from "./schemas";
import type { RecommendationReference } from "@/features/catalog/recommendation-reference";
const alternativeSchema = guidedReconfirmationInputSchema.omit({
  targetPartId: true,
});
export async function readGuidedParts(
  value: unknown,
): Promise<RecommendationReference | undefined> {
  if (!isDevelopment) return;
  const input = alternativeSchema.safeParse(value).data;
  if (!input) return;
  const prior = guidedQuoteStore.recover(input, input.revisionToken);
  if (!prior) return;
  try {
    const { id, revision, composition } = prior.tower;
    const selected = validateGuidedChoices(input, prior.tower);
    const { budgetCents, ...profile } = partsRequest(input.submission.request);
    return recommendationReferenceSchema.parse({
      origin: { id, revision },
      budgetCents,
      profile,
      confirmedTotalCents: input.confirmedTotalCents,
      items: composition.map((part) => ({
        ...part,
        offerId: selected.find((row) => row.partId === part.modelId)?.offer.id,
      })),
    });
  } catch {
    return;
  }
}

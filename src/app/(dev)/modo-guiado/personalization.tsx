"use client";
import { ImportRecommendationButton } from "@/features/build/import-recommendation-button";
import { PersonalizationContext } from "@/features/guided-setup/offers/guided-offers";
import { selectedOffer } from "@/features/guided-setup/offers/offer-selection";
import { readImport } from "./actions";
import type { PersonalizationProps } from "@/features/guided-setup/offers/guided-offers";
import type { ReactNode } from "react";
type ProviderProps = { children: ReactNode };
export function PersonalizationProvider({ children }: ProviderProps) {
  return (
    <PersonalizationContext value={renderPersonalization}>
      {children}
    </PersonalizationContext>
  );
}
function renderPersonalization({
  configuration,
  context,
  choices,
  disabled,
  total,
}: PersonalizationProps) {
  const { budgetCents, ...profile } = context.submission.request;
  const reference = {
    origin: { id: configuration.id, revision: configuration.revision },
    profile,
    budgetCents,
    confirmedTotalCents: total,
    items: configuration.items.map((part) => ({
      modelId: part.id,
      quantity: part.quantity,
      role: part.role,
      included: part.included,
      unitsPerKit: part.unitsPerKit,
      offerId: selectedOffer(part, choices).id,
    })),
  };
  return (
    <ImportRecommendationButton
      key={JSON.stringify(reference)}
      disabled={disabled}
      read={(base) => readImport(context.scenario, reference, base)}
    />
  );
}

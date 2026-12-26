"use client";
import { ImportRecommendationButton } from "@/features/build/import-recommendation-button";
import { PersonalizationContext } from "@/features/guided-setup/offers/guided-offers";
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
  reference,
  context,
  disabled,
}: PersonalizationProps) {
  return (
    <ImportRecommendationButton
      key={JSON.stringify(reference)}
      disabled={disabled}
      read={(base) => readImport(context.scenario, reference, base)}
    />
  );
}

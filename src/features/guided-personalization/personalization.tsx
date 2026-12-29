"use client";
import { useRouter } from "next/navigation";
import { ImportRecommendationButton } from "@/features/build/import-recommendation-button";
import { recordMetric } from "@/features/guided-setup/metrics/metrics-client";
import { PersonalizationContext } from "@/features/guided-setup/offers/guided-offers";
import { AlternativeContext } from "@/features/guided-setup/result/alternatives";
import { alternativeOrigin } from "@/features/guided-setup/session/guided-session";
import { listUrl } from "@/features/search/navigation";
import { startSelection } from "@/features/search/selection";
import { readImport } from "./actions";
import type { PersonalizationProps } from "@/features/guided-setup/offers/guided-offers";
import type { ReactNode } from "react";
type ProviderProps = { children: ReactNode };
export function PersonalizationProvider({ children }: ProviderProps) {
  const router = useRouter();
  return (
    <AlternativeContext
      value={(role, target, quantity, token) => {
        const category = role === "graphics" ? "placa-de-video" : role;
        startSelection(
          "guiado",
          category,
          { target, quantity: String(quantity), revision: 0 },
          { guided: alternativeOrigin(token) },
        );
        router.push(
          listUrl("", { origin: "guiado", facets: { categoria: [category] } }),
        );
      }}
    >
      <PersonalizationContext value={renderPersonalization}>
        {children}
      </PersonalizationContext>
    </AlternativeContext>
  );
}
function renderPersonalization({
  reference,
  context,
  disabled,
}: PersonalizationProps) {
  const desktop = "kind" in reference.origin;
  return (
    <ImportRecommendationButton
      key={JSON.stringify(reference)}
      desktop={desktop}
      disabled={disabled}
      onCancel={() =>
        recordMetric(context.scope, {
          type: "cancelled",
          modality: desktop ? "desktop" : "parts",
          attemptId: context.submission.attemptId,
        })
      }
      onImported={() =>
        recordMetric(context.scope, {
          type: "opened",
          modality: desktop ? "desktop" : "parts",
          attemptId: context.submission.attemptId,
        })
      }
      read={(base) => readImport(context.scenario, reference, base)}
    />
  );
}

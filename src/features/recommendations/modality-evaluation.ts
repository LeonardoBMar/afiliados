import { z } from "zod";
import { evaluateTowers } from "@/features/catalog/availability";
import { catalogSchema } from "@/features/catalog/schemas";
import { runIsolatedModality } from "./modality-coherence";
import { decidePurchaseModality } from "./modality-decision";
import { evaluateDesktopModality } from "./modality-desktop";
import {
  modalityRequestSchema,
  partsModalityOutcomeSchema,
} from "./modality-schemas";
import { recommendFromAvailability } from "./queries";
import type { ModalityDecision } from "./modality-schemas";
import type { DesktopRevision } from "@/features/catalog/desktop-composition";
import type { DesktopOfferCondition } from "@/features/catalog/desktop-offer-conditions";
import type { DesktopRevisionEvidence } from "@/features/catalog/desktop-revision";
import type { ProductCatalog } from "@/features/catalog/products";
import type { Catalog } from "@/features/catalog/schemas";

export type EvaluatePurchaseModalitiesInput = {
  catalog: ProductCatalog & { noProfileEvidence?: true };
  readyOnly?: boolean;
  desktopReadFailed?: boolean;
  desktopCatalog?: ProductCatalog;
  baselines: readonly DesktopRevision[];
  review?: unknown;
  revisions: readonly DesktopRevision[];
  conditions: readonly DesktopOfferCondition[];
  evidence: readonly DesktopRevisionEvidence[];
  request: unknown;
  now: number;
};

function toPartsCatalog(catalog: ProductCatalog): Catalog {
  const nonComponentIds = new Set(
    catalog.models
      .filter((model) => !("role" in model))
      .map((model) => model.id),
  );
  return {
    stores: catalog.stores,
    models: catalog.models.filter((model) => "role" in model),
    configurations: catalog.configurations,
    offers: catalog.offers.filter(
      (offer) => !nonComponentIds.has(offer.modelId),
    ),
  };
}

export function evaluatePurchaseModalities(
  input: EvaluatePurchaseModalitiesInput,
): ModalityDecision {
  const { preference, budgetCents, ...profile } = modalityRequestSchema.parse(
    input.request,
  );
  const now = z.number().finite().parse(input.now);
  const parts = runIsolatedModality(() => {
    const partsCatalog = catalogSchema.parse(toPartsCatalog(input.catalog));
    return partsModalityOutcomeSchema.parse(
      recommendFromAvailability(
        evaluateTowers(
          {
            ...partsCatalog,
            noProfileEvidence: input.catalog.noProfileEvidence,
          },
          profile,
          now,
        ),
        budgetCents,
      ),
    );
  });
  const desktop = input.desktopReadFailed
    ? ({ status: "error", reason: "service-unavailable" } as const)
    : runIsolatedModality(() =>
        evaluateDesktopModality({
          catalog: input.desktopCatalog ?? input.catalog,
          readyOnly: input.readyOnly,
          baselines: input.baselines,
          revisions: input.revisions,
          conditions: input.conditions,
          evidence: input.evidence,
          profile,
          budgetCents,
          now,
        }),
      );
  return decidePurchaseModality({
    request: { ...profile, budgetCents, preference },
    desktop,
    parts,
    review: input.review,
  });
}

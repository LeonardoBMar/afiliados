import type { Recommendation } from "../recommendations/schemas";
import { guidedConsultationResultSchema } from "./schemas";

const roleOrder = [
  "cpu",
  "graphics",
  "motherboard",
  "memory",
  "storage",
  "powerSupply",
  "case",
  "cooling",
] as const;

export function toGuidedConsultationResult(recommendation: Recommendation) {
  if (recommendation.status !== "recommended")
    return guidedConsultationResultSchema.parse({
      status: recommendation.status,
    });

  const { name, revision, items, totalCents } = recommendation.configuration;
  const parts = items
    .map(({ model, quantity, offers: [cheapest] }) => {
      if (!cheapest)
        throw new Error("Peça sem oferta para a quantidade exigida.");
      return {
        id: model.id,
        name: model.name,
        role: model.role,
        included: model.included,
        ...(model.unitsPerKit === undefined
          ? {}
          : { unitsPerKit: model.unitsPerKit }),
        quantity,
        subtotalCents: cheapest.pixCents,
      };
    })
    .sort((a, b) => roleOrder.indexOf(a.role) - roleOrder.indexOf(b.role));

  return guidedConsultationResultSchema.parse({
    status: "recommended",
    configuration: { name, revision, items: parts, totalCents },
  });
}

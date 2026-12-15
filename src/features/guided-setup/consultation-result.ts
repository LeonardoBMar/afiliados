import { isSimulatedReference } from "../catalog/schemas";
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

function publicReference(reference: { source: string; simulated?: boolean }) {
  return isSimulatedReference(reference)
    ? { simulated: true as const }
    : { simulated: false as const, url: reference.source };
}

export function toGuidedConsultationResult(recommendation: Recommendation) {
  if (recommendation.status === "over-budget")
    return guidedConsultationResultSchema.parse(recommendation);
  if (recommendation.status === "unavailable")
    return guidedConsultationResultSchema.parse({ status: "unavailable" });

  const { name, revision, items, totalCents, profile } =
    recommendation.configuration;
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
        ...(model.specifications && { specifications: model.specifications }),
        quantity,
        subtotalCents: cheapest.pixCents,
      };
    })
    .sort((a, b) => roleOrder.indexOf(a.role) - roleOrder.indexOf(b.role));

  return guidedConsultationResultSchema.parse({
    status: "recommended",
    configuration: {
      name,
      revision,
      items: parts,
      totalCents,
      evidence: {
        game: profile.game,
        priority: profile.priority,
        resolution: profile.resolution,
        rationale: profile.rationale,
        preset: profile.preset,
        gameVersion: profile.gameVersion,
        date: profile.date,
        methodology: profile.methodology,
        reference: publicReference(profile),
        benchmark: profile.benchmark && {
          fps: profile.benchmark.fps,
          metric: profile.benchmark.metric,
          preset: profile.benchmark.preset,
          date: profile.benchmark.date,
          methodology: profile.benchmark.methodology,
          gameVersion: profile.benchmark.gameVersion,
          upscaling: profile.benchmark.upscaling,
          frameGeneration: profile.benchmark.frameGeneration,
          reference: publicReference(profile.benchmark),
        },
      },
    },
  });
}

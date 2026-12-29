import { isSimulatedReference } from "@/features/catalog/schemas";
import { guidedConsultationResultSchema } from "../schemas";
import type { GuidedChoice } from "../schemas";
import type {
  DesktopRecommendationCandidate,
  ModalityDecision,
} from "@/features/recommendations/modality-schemas";
import type { Recommendation } from "@/features/recommendations/schemas";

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

export function toGuidedConsultationResult(
  recommendation: Recommendation,
  revisionToken?: string,
) {
  if (recommendation.status !== "recommended")
    return guidedConsultationResultSchema.parse(recommendation);

  const { id, name, revision, items, totalCents, profile } =
    recommendation.configuration;
  const parts = publicParts(items);
  return guidedConsultationResultSchema.parse({
    status: "recommended",
    configuration: {
      id,
      name,
      revision,
      revisionToken,
      items: parts,
      totalCents,
      evidence: {
        rationale: profile.rationale,
        date: profile.date,
        methodology: profile.methodology,
        reference: publicReference(profile),
        ...(profile.purpose === "study-work"
          ? { purpose: profile.purpose, workload: profile.workload }
          : {
              ...(profile.purpose && { purpose: profile.purpose }),
              game: profile.game,
              priority: profile.priority,
              resolution: profile.resolution,
              preset: profile.preset,
              gameVersion: profile.gameVersion,
              benchmark: publicMeasurement(profile.benchmark),
            }),
      },
    },
  });
}

function publicParts(
  items: Extract<
    Recommendation,
    { status: "recommended" }
  >["configuration"]["items"],
) {
  return items
    .map(({ model, quantity, offers }) => {
      const [cheapest] = offers;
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
        offers: offers.map(
          ({
            id,
            storeId,
            store,
            pixCents,
            affiliate,
            checkedAt,
            seller,
            sellerKey,
            directSale,
            fulfilledBy,
          }) => ({
            id,
            seller,
            sellerKey,
            directSale,
            fulfilledBy,
            storeId,
            store,
            pixCents,
            affiliate,
            checkedAt,
          }),
        ),
      };
    })
    .sort((a, b) => roleOrder.indexOf(a.role) - roleOrder.indexOf(b.role));
}

export function publicChoice(
  decision: ModalityDecision & Pick<GuidedChoice, "comparison">,
): GuidedChoice {
  const {
    preference,
    primaryModality,
    alternativeModality,
    primaryReason,
    requiresUserChoiceForAlternative,
    status,
    budgetSummary,
    modalities: { desktop },
  } = decision;
  return {
    preference,
    primaryModality,
    alternativeModality,
    primaryReason,
    requiresUserChoiceForAlternative,
    status,
    budgetSummary,
    comparison: decision.comparison,
    desktop:
      desktop.status === "recommended"
        ? { status: "recommended", desktop: publicDesktop(desktop.desktop) }
        : desktop,
  };
}

function publicDesktop({
  id,
  name,
  revision,
  pixCents,
  readyToUse,
  requiresInternalInstallation,
  compositionKind,
  assembly,
  limitations,
  offer,
  profile,
}: DesktopRecommendationCandidate) {
  return {
    id,
    name,
    revision,
    pixCents,
    readyToUse,
    requiresInternalInstallation,
    compositionKind,
    pendingInstallations:
      assembly.status === "partial-assembly"
        ? assembly.pendingInstallations
        : undefined,
    limitations,
    offer: {
      id: offer.id,
      affiliate: offer.affiliate,
      checkedAt: offer.checkedAt,
      directSale: offer.directSale,
      fulfilledBy: offer.fulfilledBy,
      store: offer.store,
      seller: offer.seller,
    },
    profile:
      profile.purpose === "study-work"
        ? { purpose: profile.purpose, workload: profile.workload }
        : {
            game: profile.game,
            priority: profile.priority,
            resolution: profile.resolution,
          },
    rationale: profile.rationale,
    benchmark:
      profile.purpose === "study-work"
        ? undefined
        : publicMeasurement(profile.benchmark),
  };
}

function publicMeasurement(
  benchmark: Extract<
    DesktopRecommendationCandidate["profile"],
    { game: string }
  >["benchmark"],
) {
  return (
    benchmark && {
      fps: benchmark.fps,
      metric: benchmark.metric,
      preset: benchmark.preset,
      date: benchmark.date,
      methodology: benchmark.methodology,
      gameVersion: benchmark.gameVersion,
      upscaling: benchmark.upscaling,
      frameGeneration: benchmark.frameGeneration,
      reference: publicReference(benchmark),
    }
  );
}

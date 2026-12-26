import { compareId, evaluateTowers } from "@/features/catalog/availability";
import { readCatalog } from "@/features/catalog/read";
import { guidedRequestSchema } from "@/features/catalog/schemas";
import { profileRequest } from "@/features/catalog/slices";
import { recommendFromAvailability } from "@/features/recommendations/queries";
import { GuidedReadError } from "../consultation/consultation";
import { collectOfferChanges } from "./offer-changes";
import { guidedReconfirmationSelectionSchema } from "./reconfirmation-schemas";
import type {
  GuidedReconfirmationChange,
  GuidedReconfirmationInput,
} from "./reconfirmation-schemas";
import type { AvailableTower } from "@/features/catalog/availability";
import type { CatalogSource } from "@/features/catalog/read";
import type { Catalog } from "@/features/catalog/schemas";

export function presentedTower(
  tower: Pick<AvailableTower, "id" | "revision" | "items">,
  catalog: Catalog,
) {
  const listings = new Map(catalog.offers.map((offer) => [offer.id, offer]));
  const composition = tower.items
    .map(({ model, quantity }) => ({
      modelId: model.id,
      quantity,
      role: model.role,
      unitsPerKit: model.unitsPerKit,
      included: [...model.included].sort(),
    }))
    .sort((a, b) => compareId(a.modelId, b.modelId));
  const offersByPart = new Map(
    tower.items.map(({ model, quantity, offers }) => [
      model.id,
      new Map(
        offers.map((offer) => {
          const listing = listings.get(offer.id);
          if (!listing?.url) throw new Error("Destino da oferta ausente.");
          const { url, sellerId, fulfilledBy } = listing;
          return [
            offer.id,
            { ...offer, quantity, url, sellerId, fulfilledBy },
          ] as const;
        }),
      ),
    ]),
  );
  return { composition, id: tower.id, revision: tower.revision, offersByPart };
}

type PresentedTower = ReturnType<typeof presentedTower>;
function validateSelection(selection: unknown, previous: PresentedTower) {
  const input = guidedReconfirmationSelectionSchema.parse(selection);
  const selected = validateGuidedChoices(input, previous);
  const target = selected.find(({ partId }) => partId === input.targetPartId);
  if (!target)
    throw new GuidedReadError("rejected", "Peça ausente na seleção.");
  return { selected, target };
}
export function validateGuidedChoices(
  {
    choices,
    confirmedTotalCents,
  }: Pick<GuidedReconfirmationInput, "choices" | "confirmedTotalCents">,
  previous: PresentedTower,
) {
  const selectedParts = new Set<string>();
  const selected = choices.map(({ partId, offerId }) => {
    const offer = previous.offersByPart.get(partId)?.get(offerId);
    if (!offer || selectedParts.has(partId))
      throw new GuidedReadError(
        "rejected",
        "Escolha incompatível com a torre apresentada.",
      );
    selectedParts.add(partId);
    return { partId, offer };
  });
  if (
    selectedParts.size !== previous.offersByPart.size ||
    selected.reduce((sum, { offer }) => sum + offer.pixCents, 0) !==
      confirmedTotalCents
  )
    throw new GuidedReadError(
      "rejected",
      "Seleção incompleta ou total incompatível.",
    );

  return selected;
}

function findMatchingTower(
  availability: ReturnType<typeof evaluateTowers>,
  previous: PresentedTower,
  budgetCents: number,
) {
  return availability.status === "available"
    ? availability.towers.find(
        ({ id, revision, totalCents }) =>
          id === previous.id &&
          revision === previous.revision &&
          totalCents <= budgetCents,
      )
    : undefined;
}

function resolveReconfirmationOutcome({
  recommendation,
  matched,
  previous,
  catalog,
  changes,
  target,
}: {
  recommendation: ReturnType<typeof recommendFromAvailability>;
  matched: boolean;
  previous: PresentedTower;
  catalog: Catalog;
  changes: GuidedReconfirmationChange[];
  target: ReturnType<typeof validateSelection>["target"];
}) {
  if (recommendation.status !== "recommended") {
    const removed = catalog.configurations.some(
      ({ id, revision, status }) =>
        id === previous.id &&
        revision === previous.revision &&
        status === "archived",
    );
    const diagnostics = removed
      ? [...changes, { reason: "tower-replaced" as const }]
      : changes;
    return {
      status: "blocked",
      reason: recommendation.status,
      recommendation,
      ...(diagnostics.length > 0 && { changes: diagnostics }),
    } as const;
  }

  const snapshot = presentedTower(recommendation.configuration, catalog);
  if (
    !matched ||
    JSON.stringify(snapshot.composition) !==
      JSON.stringify(previous.composition)
  )
    return {
      status: "blocked",
      reason: "tower-replaced",
      recommendation,
      snapshot,
      ...(changes.length > 0 && { changes }),
    } as const;

  if (changes.length)
    return {
      status: "blocked",
      reason: "conditions-changed",
      recommendation,
      changes,
      snapshot,
    } as const;

  return {
    status: "approved",
    affiliate: target.offer.affiliate,
    recommendation,
    snapshot,
  } as const;
}

export function createGuidedReconfirmationQuery(
  load: CatalogSource["load"],
  clock: () => Date,
) {
  return async (
    answers: unknown,
    selection: unknown,
    previous: PresentedTower,
  ) => {
    const request = guidedRequestSchema.parse(answers);
    const { selected, target } = validateSelection(selection, previous);
    const { catalog, now } = await readCatalog(
      { load, clock },
      {
        ...profileRequest(request),
        kind: "selection",
        id: previous.id,
        revision: previous.revision,
        modelIds: selected.map(({ partId }) => partId),
      },
    );
    const availability = evaluateTowers(catalog, request, now, {
      id: previous.id,
      revision: previous.revision,
      choices: new Map(selected.map(({ partId, offer }) => [partId, offer.id])),
    });
    const candidate = findMatchingTower(
      availability,
      previous,
      request.budgetCents,
    );
    const recommendation = candidate
      ? { status: "recommended" as const, configuration: candidate }
      : recommendFromAvailability(availability, request.budgetCents);

    return resolveReconfirmationOutcome({
      recommendation,
      matched: Boolean(candidate),
      previous,
      catalog,
      changes: collectOfferChanges(selected, catalog, now, candidate),
      target,
    });
  };
}

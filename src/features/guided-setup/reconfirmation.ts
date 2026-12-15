import { z } from "zod";
import {
  compareId,
  evaluateTowers,
  isOfferExpired,
  type AvailableTower,
} from "../catalog/availability";
import {
  catalogSchema,
  guidedRequestSchema,
  type Catalog,
} from "../catalog/schemas";
import { recommendFromAvailability } from "../recommendations/queries";
import { GuidedReadError } from "./consultation";
import {
  guidedReconfirmationSelectionSchema,
  type GuidedReconfirmationChange,
} from "./reconfirmation-schemas";

export function presentedTower(tower: AvailableTower, catalog: Catalog) {
  const urls = new Map(catalog.offers.map(({ id, url }) => [id, url]));
  const composition = JSON.stringify(
    tower.items
      .map(({ model, quantity }) => ({
        modelId: model.id,
        quantity,
        role: model.role,
        unitsPerKit: model.unitsPerKit,
        included: [...model.included].sort(),
      }))
      .sort((a, b) => compareId(a.modelId, b.modelId)),
  );
  const offersByPart = new Map(
    tower.items.map(({ model, offers }) => [
      model.id,
      new Map(
        offers.map((offer) => {
          const url = urls.get(offer.id);
          if (!url) throw new Error("Destino da oferta ausente.");
          return [offer.id, { ...offer, url }] as const;
        }),
      ),
    ]),
  );
  return { composition, id: tower.id, revision: tower.revision, offersByPart };
}

type PresentedTower = ReturnType<typeof presentedTower>;
type PresentedOffer = AvailableTower["items"][number]["offers"][number] & {
  url: string;
};

function changesForOffer(
  before: PresentedOffer,
  current: PresentedOffer | undefined,
  partId: string,
  catalog: Catalog,
  now: number,
): GuidedReconfirmationChange[] {
  if (!current) {
    const stillListed = catalog.offers.find(({ id }) => id === before.id);
    const expired = stillListed && isOfferExpired(stillListed, now);
    if (expired) return [{ partId, reason: "expired" }];
    return [
      {
        partId,
        reason: stillListed?.inStock === false ? "out-of-stock" : "offer",
      },
    ];
  }

  const changes: GuidedReconfirmationChange[] = [];
  if (before.pixCents !== current.pixCents)
    changes.push({ partId, reason: "price" });
  if (before.storeId !== current.storeId || before.store !== current.store)
    changes.push({ partId, reason: "store" });
  if (before.affiliate !== current.affiliate)
    changes.push({ partId, reason: "affiliate" });
  if (before.url !== current.url)
    changes.push({ partId, reason: "destination" });
  return changes;
}

export function createGuidedReconfirmationQuery(
  load: () => Promise<unknown>,
  clock: () => Date,
) {
  return async (
    answers: unknown,
    selection: unknown,
    previous: PresentedTower,
  ) => {
    const request = guidedRequestSchema.parse(answers);
    const { choices, targetPartId, confirmedTotalCents } =
      guidedReconfirmationSelectionSchema.parse(selection);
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
      !selectedParts.has(targetPartId) ||
      selected.reduce((sum, { offer }) => sum + offer.pixCents, 0) !==
        confirmedTotalCents
    )
      throw new GuidedReadError(
        "rejected",
        "Seleção incompleta ou total incompatível.",
      );

    const catalog = catalogSchema.parse(await load());
    const now = z.date().parse(clock()).getTime();
    const availability = evaluateTowers(catalog, request, now);
    const candidate =
      availability.status === "available"
        ? availability.towers.find(
            ({ id, revision, totalCents }) =>
              id === previous.id &&
              revision === previous.revision &&
              totalCents <= request.budgetCents,
          )
        : undefined;
    const recommendation = candidate
      ? { status: "recommended" as const, configuration: candidate }
      : recommendFromAvailability(availability, request.budgetCents);
    if (recommendation.status !== "recommended")
      return {
        status: "blocked",
        reason: recommendation.status,
        recommendation,
      } as const;

    const snapshot = presentedTower(recommendation.configuration, catalog);
    if (!candidate || snapshot.composition !== previous.composition)
      return {
        status: "blocked",
        reason: "tower-replaced",
        recommendation,
        snapshot,
      } as const;

    const changes = selected.flatMap(({ partId, offer }) =>
      changesForOffer(
        offer,
        snapshot.offersByPart.get(partId)?.get(offer.id),
        partId,
        catalog,
        now,
      ),
    );
    if (changes.length)
      return {
        status: "blocked",
        reason: "conditions-changed",
        recommendation,
        changes,
        snapshot,
      } as const;

    const target = selected.find(({ partId }) => partId === targetPartId);
    if (!target) throw new Error("Oferta de destino ausente.");
    return {
      status: "approved",
      affiliate: target.offer.affiliate,
      recommendation,
      snapshot,
    } as const;
  };
}

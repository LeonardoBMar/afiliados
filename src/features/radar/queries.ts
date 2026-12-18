import { createHash } from "node:crypto";
import { z } from "zod";
import { compareId, eligibleOffers } from "../catalog/availability";
import {
  radarCatalogSchema,
  radarRequestSchema,
  radarResultSchema,
  radarSelectionSchema,
  radarRevalidationSchema,
  type RadarCard,
  type RadarCatalog,
} from "./schemas";

const radarQuantity = 1;

function bestOffers(catalog: RadarCatalog, now: number) {
  const eligible = eligibleOffers(catalog, now).filter(
    (offer) => offer.quantity === radarQuantity,
  );

  const byModel = new Map<string, (typeof eligible)[number]>();
  for (const offer of eligible) {
    if (!byModel.has(offer.modelId)) byModel.set(offer.modelId, offer);
  }
  return byModel;
}

type RadarOffer = RadarCatalog["offers"][number] & {
  seller: string;
  directSale: boolean;
};

function toCard(
  model: RadarCard["model"],
  offer: RadarOffer,
  store: string,
): RadarCard {
  const { id, affiliate, pixCents, checkedAt, reference } = offer;
  const comparable =
    reference &&
    reference.modelId === offer.modelId &&
    reference.storeId === offer.storeId &&
    reference.sellerId === offer.sellerId &&
    reference.quantity === radarQuantity &&
    !reference.conditional &&
    reference.pixCents > pixCents &&
    Date.parse(reference.checkedAt) < Date.parse(checkedAt);
  return {
    model,
    offer: {
      id,
      affiliate,
      pixCents,
      checkedAt,
      store,
      seller: offer.seller,
      directSale: offer.directSale,
      fulfilledBy: offer.fulfilledBy,
    },
    selection: createHash("sha256")
      .update(
        JSON.stringify([
          model.id,
          model.name,
          id,
          offer.storeId,
          offer.sellerId,
          offer.seller,
          offer.directSale,
          offer.fulfilledBy,
          store,
          offer.quantity,
          pixCents,
          affiliate,
          offer.url,
        ]),
      )
      .digest("base64url"),
    ...(comparable ? { referenceCents: reference.pixCents } : {}),
  };
}

function compareCards(a: RadarCard, b: RadarCard) {
  return (
    Number(!!b.referenceCents) - Number(!!a.referenceCents) ||
    Date.parse(b.offer.checkedAt) - Date.parse(a.offer.checkedAt) ||
    compareId(a.model.id, b.model.id)
  );
}

async function readOffers(load: () => Promise<unknown>, clock: () => Date) {
  const catalog = radarCatalogSchema.parse(await load());
  const byModel = bestOffers(catalog, z.date().parse(clock()).getTime());
  return { catalog, byModel };
}

export function createRadarQuery(
  load: () => Promise<unknown>,
  clock: () => Date,
) {
  return async (input: unknown) => {
    const { view } = radarRequestSchema.parse(input);
    const { catalog, byModel } = await readOffers(load, clock);
    const stores = new Map(catalog.stores.map(({ id, name }) => [id, name]));
    const cards = catalog.models.flatMap((model) => {
      const offer = byModel.get(model.id);
      const store = offer && stores.get(offer.storeId);
      return offer && store ? [toCard(model, offer, store)] : [];
    });
    cards.sort(compareCards);
    const selected =
      view === "highlights"
        ? (["component", "peripheral"] as const).flatMap((kind) =>
            cards.filter(({ model }) => model.kind === kind).slice(0, 2),
          )
        : cards;
    return radarResultSchema.parse(
      selected.length
        ? { status: "available", cards: selected }
        : { status: "empty" },
    );
  };
}

export function createRadarRevalidation(
  load: () => Promise<unknown>,
  clock: () => Date,
) {
  return async (input: unknown) => {
    const { modelId, selection } = radarSelectionSchema.parse(input);
    const { catalog, byModel } = await readOffers(load, clock);
    const offer = byModel.get(modelId);
    const model = catalog.models.find(({ id }) => id === modelId);
    const store = catalog.stores.find(({ id }) => id === offer?.storeId);
    if (!offer || !model || !store) return { status: "unavailable" } as const;

    const card = toCard(model, offer, store.name);
    return radarRevalidationSchema.parse(
      card.selection === selection
        ? { status: "confirmed" }
        : { status: "changed", card },
    );
  };
}

import type { CatalogSource } from "../catalog/read";
import type { ProductRequest } from "../catalog/slices";

import { createHash } from "node:crypto";
import { z } from "zod";
import { productPage } from "./product-page";
import {
  radarCatalogSchema,
  radarRequestSchema,
  radarResultSchema,
  radarSelectionSchema,
  radarRevalidationSchema,
  type RadarCard,
  type RadarCatalog,
} from "./schemas";

type RadarOffer = RadarCatalog["offers"][number] & {
  seller: string;
  directSale: boolean;
};

function toCard(
  model: RadarCard["model"],
  offer: RadarOffer,
  store: string,
  referenceCents: number | undefined,
): RadarCard {
  const { id, affiliate, pixCents, checkedAt } = offer;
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
    ...(referenceCents ? { referenceCents } : {}),
  };
}

async function readRadarCards(
  { load, clock }: CatalogSource,
  request: ProductRequest,
) {
  const catalog = radarCatalogSchema.parse(await load(request));
  const now = z.date().parse(clock()).getTime();
  const view = request.kind === "page" ? request.view : "all";
  const stores = new Map(catalog.stores.map(({ id, name }) => [id, name]));
  return productPage(catalog, now, view).flatMap(
    ({ model, offer, referenceCents }) => {
      const store = stores.get(offer.storeId);
      return store ? [toCard(model, offer, store, referenceCents)] : [];
    },
  );
}

export function createRadarQuery(
  load: CatalogSource["load"],
  clock: () => Date,
) {
  return async (input: unknown) => {
    const { view } = radarRequestSchema.parse(input);
    const selected = await readRadarCards(
      { load, clock },
      { kind: "page", view },
    );
    return radarResultSchema.parse(
      selected.length
        ? { status: "available", cards: selected }
        : { status: "empty" },
    );
  };
}

export function createRadarRevalidation(
  load: CatalogSource["load"],
  clock: () => Date,
) {
  return async (input: unknown) => {
    const { modelId, selection } = radarSelectionSchema.parse(input);
    const cards = await readRadarCards(
      { load, clock },
      { kind: "model", modelId },
    );
    const card = cards.find((c) => c.model.id === modelId);
    if (!card) return { status: "unavailable" } as const;
    return radarRevalidationSchema.parse(
      card.selection === selection
        ? { status: "confirmed" }
        : { status: "changed", card },
    );
  };
}

import { z } from "zod";
import { presentOffer } from "@/features/catalog/present-offer";
import { productPage } from "./product-page";
import {
  radarCatalogSchema,
  radarRequestSchema,
  radarResultSchema,
  radarRevalidationSchema,
  radarSelectionSchema,
} from "./schemas";
import type { RadarCard, RadarCatalog } from "./schemas";
import type { CatalogSource } from "@/features/catalog/read";
import type { ProductRequest } from "@/features/catalog/slices";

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
  return {
    model,
    ...presentOffer(model, offer, store),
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

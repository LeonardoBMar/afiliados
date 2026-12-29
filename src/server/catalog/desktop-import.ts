import "server-only";
import {
  isDesktopModel,
  validateDesktopRevision,
} from "@/features/catalog/desktop-composition";
import { desktopMarket } from "@/features/catalog/desktop-evaluation";
import { compareDesktopRevisions } from "@/features/catalog/desktop-revision";
import type { DesktopCompositionItem } from "@/features/catalog/desktop-composition";
import type { desktopListingSchema } from "@/features/catalog/desktop-offer-conditions";
import type { ProductCatalog } from "@/features/catalog/products";
import type { BuildOrigin } from "@/features/catalog/recommendation-reference";
import type { z } from "zod";
type Origin = BuildOrigin;
type DesktopCatalog = ProductCatalog & {
  desktops: z.infer<typeof desktopListingSchema>[];
};
export function desktopImportSnapshot(
  catalog: DesktopCatalog,
  origin: Origin,
  now: number,
) {
  const desktop = catalog.models.find((model) => model.id === origin.id);
  if (!isDesktopModel(desktop) || desktop.status !== "published") return;
  const listing = exactListing(catalog, origin);
  if (!listing) return;
  const { revision } = listing;
  const items = verifiedItems(catalog, revision.composition.items);
  if (!items) return;
  const market = desktopMarket({
    catalog,
    desktopId: origin.id,
    revision: origin.revision,
    revisions: [revision],
    conditions: listing.conditions,
    now,
  });
  return {
    items,
    name: desktop.name,
    slug: desktop.id,
    priceCents: market.offers[0]?.packagePixCents,
  };
}
function verifiedItems(
  catalog: DesktopCatalog,
  composition: readonly DesktopCompositionItem[],
) {
  const items = [];
  for (const { modelId, quantity, role, hardwareRevision } of composition) {
    const model = catalog.models.find((item) => item.id === modelId);
    if (
      !model ||
      !("role" in model) ||
      model.role !== role ||
      model.status !== "published" ||
      model.hardwareRevision !== hardwareRevision
    )
      return;
    items.push({
      modelId,
      quantity,
      unitsPerKit: model.unitsPerKit,
      included: model.included,
    });
  }
  return items;
}

function exactListing(catalog: DesktopCatalog, origin: Origin) {
  const listings = catalog.desktops.filter(
    ({ revision }) =>
      revision.desktopId === origin.id && revision.status === "published",
  );
  const [listing] = listings;
  if (
    !listing ||
    listings.length !== 1 ||
    listing.revision.revision !== origin.revision
  )
    return;
  const revision = validateDesktopRevision(catalog, listing.revision).data;
  if (
    !revision ||
    revision.composition.kind !== "exact" ||
    listing.baseline?.revision !== origin.revision ||
    compareDesktopRevisions(listing.baseline, revision).status !== "unchanged"
  )
    return;
  return { ...listing, revision };
}

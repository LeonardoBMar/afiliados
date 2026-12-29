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
type DesktopCatalog = ProductCatalog & {
  desktops: z.infer<typeof desktopListingSchema>[];
};
export function desktopImportSnapshot(
  catalog: DesktopCatalog,
  origin: BuildOrigin,
  now: number,
  offerId?: string,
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
    conditions:
      offerId === undefined
        ? listing.conditions
        : listing.conditions.filter((item) => item.offerId === offerId),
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

function exactListing(catalog: DesktopCatalog, origin: BuildOrigin) {
  const listing = publishedListing(catalog, origin.id);
  if (!listing || listing.revision.revision !== origin.revision) return;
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

export function desktopBuildOrigin(
  catalog: DesktopCatalog,
  origin: BuildOrigin,
  now: number,
) {
  const desktop = desktopImportSnapshot(catalog, origin, now);
  if (!desktop)
    return { desktopOrigin: currentDesktop(catalog, origin.id, now) };
  return {
    desktopOrigin: {
      name: desktop.name,
      slug: desktop.slug,
      revision: origin.revision,
      verified: true,
      priceCents: desktop.priceCents,
    },
    originalItems: desktop.items.map(({ modelId, quantity }) => ({
      modelId,
      quantity,
    })),
  };
}

function currentDesktop(
  catalog: DesktopCatalog,
  desktopId: string,
  now: number,
) {
  const model = catalog.models.find((item) => item.id === desktopId);
  if (!isDesktopModel(model) || model.status !== "published") return;
  const listing = publishedListing(catalog, desktopId);
  if (!listing) return;
  const { revision, conditions } = listing;
  const market = desktopMarket({
    catalog,
    desktopId,
    revision: revision.revision,
    revisions: [revision],
    conditions,
    now,
  });
  return {
    name: model.name,
    slug: model.id,
    revision: revision.revision,
    verified: false,
    priceCents: market.offers[0]?.packagePixCents,
  };
}

function publishedListing(catalog: DesktopCatalog, desktopId: string) {
  const listings = catalog.desktops.filter(
    ({ revision }) =>
      revision.desktopId === desktopId && revision.status === "published",
  );
  if (listings.length === 1) return listings[0];
}

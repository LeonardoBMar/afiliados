import { desktopListingSchema } from "@/features/catalog/desktop-offer-conditions";
import { dataSheet, towerInclusions } from "./catalog-specifications";
import { createMultiSellerCatalog } from "./desktop-offers";
import {
  atlasWarranty,
  createAtlasCondition,
  createAtlasRevision,
  createIntegratedAtlasRevision,
  listingSource,
} from "./desktop-revision";
import { offer } from "./stores";
import type { DesktopRevision } from "@/features/catalog/desktop-composition";

const storage = "SSD de 1 TB conforme estoque";
const models = [
  { id: "atlas-g-flex", name: "Atlas G Flex", pixCents: 429_000 },
  { id: "atlas-home", name: "Atlas Home", pixCents: 249_000, months: 12 },
  { id: "atlas-pro", name: "Atlas Pro", pixCents: 519_000, months: 24 },
  { id: "atlas-plus", name: "Atlas Plus", pixCents: 499_000 },
];
export function isComparisonModel(modelId: string) {
  return models.some(({ id }) => modelId === id);
}

function desktopRevision(desktopId: string): DesktopRevision {
  const revision: DesktopRevision =
    desktopId === "atlas-home"
      ? createIntegratedAtlasRevision()
      : createAtlasRevision();
  revision.desktopId = desktopId;
  const { items } = revision.composition;
  if (desktopId === "atlas-home")
    revision.inclusions = towerInclusions(
      new Set(items.map((item) => item.modelId)),
    );
  if (desktopId === "atlas-g-flex") {
    revision.composition = {
      kind: "variable",
      items: items.filter((item) => item.role !== "storage"),
      gaps: [
        {
          role: "storage",
          kind: "variable",
          summary: storage,
          source: { ...listingSource },
        },
      ],
    };
  }
  if (desktopId === "atlas-pro") {
    revision.revision = 2;
    for (const item of items)
      if (item.role === "graphics") item.modelId = "gpu-4060-ti";
  }
  if (desktopId === "atlas-plus")
    for (const item of items) if (item.role === "memory") item.quantity = 2;
  return revision;
}

export function createComparisonCatalog() {
  const catalog = createMultiSellerCatalog();
  const desktops = desktopListingSchema.array().parse(catalog.desktops);
  for (const { id, name, pixCents, months } of models) {
    const revision = desktopRevision(id);
    const listing = offer(id, 1, pixCents);
    listing.inStock = id !== "atlas-plus";
    catalog.offers.push(listing);
    catalog.models.push({
      id,
      name,
      familyId: id === "atlas-g-flex" ? "atlas" : id,
      brand: "Atlas",
      status: "published",
      kind: "desktop",
      category: "computador",
      technical:
        id === "atlas-g-flex"
          ? { storage: { value: storage, source: dataSheet(id) } }
          : undefined,
    });
    desktops.push(
      desktopListingSchema.parse({
        revision,
        conditions: [
          {
            ...createAtlasCondition(),
            desktopId: id,
            revision: revision.revision,
            offerId: listing.id,
            warranty: months ? atlasWarranty(months) : undefined,
          },
        ],
      }),
    );
  }
  return { ...catalog, desktops };
}

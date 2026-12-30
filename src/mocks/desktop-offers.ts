import { desktopOfferConditionSchema } from "@/features/catalog/desktop-offer-conditions";
import { storeIdSchema } from "@/features/catalog/sellers";
import { referenceTime } from "./catalog-clock";
import { createAtlasCondition, createAtlasRevision } from "./desktop-revision";
import { createProductCatalog, createSearchCatalog } from "./products";
import { directId, offer as mockOffer, partnerId } from "./stores";
import type { DesktopRevision } from "@/features/catalog/desktop-composition";
export function createMultiSellerCatalog() {
  const catalog = createSearchCatalog();
  catalog.offers.push(
    {
      ...mockOffer("atlas-g", 1, 449_000),
      id: "oferta-atlas-g-orbital",
      storeId: storeIdSchema.parse("orbital"),
      sellerId: partnerId,
      fulfilledBy: "platform",
      url: "https://orbital.example/atlas-g",
    },
    {
      ...mockOffer("atlas-g", 1, 489_000),
      id: "oferta-atlas-g-loja-b",
      storeId: storeIdSchema.parse("loja-b"),
      sellerId: directId,
      url: "https://loja-b.example/atlas-g",
    },
  );
  const [atlas] = catalog.desktops;
  if (!atlas) throw new Error("Ficha do Atlas G ausente");
  const base = createAtlasCondition();
  atlas.conditions.push(
    partnerCondition(),
    desktopOfferConditionSchema.parse({
      ...base,
      offerId: "oferta-atlas-g-loja-b",
      storeId: "loja-b",
      source: { kind: "seller", reference: "Anúncio simulado da loja B" },
      assembly: {
        status: "partial-assembly",
        pendingInstallations: ["graphics"],
      },
    }),
  );
  return catalog;
}

function partnerCondition() {
  return desktopOfferConditionSchema.parse({
    ...createAtlasCondition(),
    offerId: "oferta-atlas-g-orbital",
    storeId: "orbital",
    sellerId: partnerId,
    assembly: { status: "without-os" },
    bundle: {
      monitor: { status: "unknown" },
      keyboard: { status: "included", description: "USB com fio" },
      mouse: { status: "included", modelId: "vector-m2" },
    },
    operatingSystem: { installed: "absent" },
    source: { kind: "seller", reference: "Anúncio simulado da Orbital" },
  });
}

type Scenario =
  | "current"
  | "alternative"
  | "archived"
  | "missing-price"
  | "partial"
  | "expired";

export function createDesktopMarket(scenario: Scenario = "current") {
  const catalog =
    scenario === "alternative"
      ? createMultiSellerCatalog()
      : createProductCatalog();
  const atlas = createAtlasRevision();
  const revisions: DesktopRevision[] = [atlas];
  const base = createAtlasCondition();
  const conditions = [desktopOfferConditionSchema.parse(base)];
  if (scenario === "alternative") conditions.push(partnerCondition());
  if (scenario === "archived") {
    revisions.unshift({ ...atlas, status: "archived" });
    atlas.revision = 2;
    conditions[0] = desktopOfferConditionSchema.parse({ ...base, revision: 2 });
    catalog.offers.push({
      ...mockOffer(atlas.desktopId, 1, 300_000),
      id: "antiga",
    });
    conditions.push(
      desktopOfferConditionSchema.parse({ ...base, offerId: "antiga" }),
    );
  }
  if (scenario === "missing-price")
    catalog.offers = catalog.offers.filter(
      (entry) => entry.id !== base.offerId,
    );
  if (scenario === "partial")
    conditions[0] = desktopOfferConditionSchema.parse({
      ...base,
      assembly: {
        status: "partial-assembly",
        pendingInstallations: ["graphics", "cooling"],
      },
    });
  if (scenario === "expired")
    catalog.offers = catalog.offers.map((entry) =>
      entry.id === base.offerId
        ? { ...entry, sourceExpiresAt: referenceTime }
        : entry,
    );
  return {
    catalog,
    revisions,
    conditions,
    now: Date.parse(referenceTime),
    desktopId: atlas.desktopId,
    revision: atlas.revision,
  };
}

import { isDesktopModel } from "./desktop-composition";
import { desktopMarket, rankDesktopOffers } from "./desktop-evaluation";
import { desktopListingSchema } from "./desktop-offer-conditions";
import { compareDesktopRevisions } from "./desktop-revision";
import { offerIdentity, presentRankedOffers } from "./present-offer";
import { offerChangeReason, sameVariant } from "./product-offer-check";
import { productDisplaySchema } from "./products";
import type { ProductCatalog } from "./products";
import type { z } from "zod";

export type DesktopExitSnapshot = NonNullable<
  ReturnType<typeof desktopExitSnapshot>
>;
export function desktopExitSnapshot(
  catalog: ProductCatalog,
  listing: z.infer<typeof desktopListingSchema> | undefined,
  offerId: string,
  now: number,
) {
  const parsed = desktopListingSchema.safeParse(listing);
  if (!parsed.success) return;
  const { revision, conditions } = parsed.data;
  const { desktopId } = revision;
  const model = catalog.models.find((item) => item.id === desktopId);
  if (!isDesktopModel(model) || model.status !== "published") return;
  const market = desktopMarket({
    catalog,
    desktopId,
    revision: revision.revision,
    revisions: [revision],
    conditions,
    now,
  });
  const chosen = market.offers.find((item) => item.offer.id === offerId);
  if (!chosen) return;
  const [row] = presentRankedOffers(
    catalog,
    model,
    now,
    rankDesktopOffers([chosen]),
  );
  if (!row) return;
  return {
    model: productDisplaySchema.parse(model),
    revision,
    condition: chosen.condition,
    identity: offerIdentity(chosen.offer),
    row,
  };
}

export function compareDesktopExit(
  previous: DesktopExitSnapshot | undefined,
  current: DesktopExitSnapshot | undefined,
) {
  if (!previous || !current) return { status: "unavailable" } as const;
  if (
    previous.revision.revision !== current.revision.revision ||
    compareDesktopRevisions(previous.revision, current.revision).status !==
      "unchanged" ||
    !sameVariant(previous.model, current.model)
  )
    return { status: "changed", reason: "variant" } as const;
  const reason = desktopOfferChange(previous, current);
  if (reason) return { status: "changed", reason } as const;
  return {
    status: "confirmed",
    affiliate: current.row.offer.affiliate,
  } as const;
}

function desktopOfferChange(
  previous: DesktopExitSnapshot,
  current: DesktopExitSnapshot,
) {
  const reason =
    previous.row.selection !== current.row.selection
      ? offerChangeReason(previous, current.row.offer, current.identity)
      : undefined;
  if (reason && reason !== "price-increased" && reason !== "price-decreased")
    return reason;
  if (JSON.stringify(previous.condition) !== JSON.stringify(current.condition))
    return "conditions";
  return reason;
}

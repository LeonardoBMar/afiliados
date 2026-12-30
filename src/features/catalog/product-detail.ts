import { z } from "zod";
import { compareId, indexOffers } from "./availability";
import { evidenceSchema, presentedBenefits } from "./benefits";
import { isDesktopModel, validateDesktopRevision } from "./desktop-composition";
import { rankDesktopOffers, selectDesktopOffers } from "./desktop-evaluation";
import { desktopFacts } from "./desktop-facts";
import { desktopListingSchema } from "./desktop-offer-conditions";
import { evaluateDesktopReadiness } from "./desktop-readiness";
import { offerIdentity, presentRankedOffers } from "./present-offer";
import { isPublishedVariant, resolveProductVariant } from "./product-variant";
import {
  modelThumbnail,
  productCatalogSchema,
  productDisplaySchema,
} from "./products";
import { modelSchema, presentedOfferSchema } from "./schemas";
import { detailInputSchema } from "./slices";
import type {
  DesktopBundleContents,
  ResolvedDesktopOfferCondition,
} from "./desktop-offer-conditions";
import type { RankedOffers } from "./present-offer";
import type { ProductCatalog } from "./products";
import type { CatalogSource } from "./read";

type Product = ProductCatalog["models"][number];

export function categoryImages(model: Product) {
  const src = modelThumbnail(model);
  return src
    ? [{ src, source: "KuroTech BR", kind: "illustration", rights: "owned" }]
    : [];
}

export const detailOfferSchema = presentedOfferSchema.extend(presentedBenefits);
type DetailOffer = z.infer<typeof detailOfferSchema>;

export function offerReference(
  detail: {
    model: z.infer<typeof productDisplaySchema>;
    identities: ReturnType<typeof offerIdentity>[];
  },
  row: DetailOffer,
) {
  return {
    model: detail.model,
    row,
    identity: detail.identities.find((item) => item.id === row.offer.id),
  };
}

function groupOffers(ranked: RankedOffers, offers: DetailOffer[]) {
  const byId = new Map(offers.map((row) => [row.offer.id, row]));
  const groups = new Map<
    string,
    { best: DetailOffer; others: DetailOffer[] }
  >();
  for (const [storeId, leader] of ranked.bestByStore) {
    const best = byId.get(leader.id);
    if (best) groups.set(storeId, { best, others: [] });
  }
  for (const { id, storeId } of ranked.offers) {
    const group = groups.get(storeId);
    const row = byId.get(id);
    if (group && row && group.best !== row) group.others.push(row);
  }
  return Array.from(groups.values());
}

const illustration = z.strictObject({
  src: z.string().startsWith("/"),
  source: z.literal("KuroTech BR"),
  kind: z.literal("illustration"),
  rights: z.literal("owned"),
});
const modelImage = z.strictObject({
  kind: z.enum(["photo", "render"]),
  modelId: modelSchema.shape.id,
  src: z.string().regex(/^\/imagens\/produtos\/[a-z0-9_-]+\.webp$/i),
  source: z.string().trim().min(1),
  rights: z.enum(["owned", "authorized"]),
});
export const detailSliceSchema = productCatalogSchema.safeExtend({
  desktop: desktopListingSchema.optional(),
  evidence: z.array(evidenceSchema).optional(),
  modelId: modelSchema.shape.id,
  images: z.union([z.array(illustration).max(1), z.array(modelImage)]),
});

export function productVariant(model: Product) {
  return {
    id: model.id,
    name: model.name,
    ...("role" in model
      ? {
          hardwareRevision: model.hardwareRevision,
          color: model.color,
          unitsPerKit: model.unitsPerKit,
        }
      : { layout: model.technical?.layout }),
    ...("capacityGb" in model ? { capacityGb: model.capacityGb } : {}),
  };
}

function presentBundle({
  condition,
  includedPeripherals,
}: ResolvedDesktopOfferCondition): DesktopBundleContents {
  if (!condition.source) {
    return {
      monitor: { status: "unknown" },
      keyboard: { status: "unknown" },
      mouse: { status: "unknown" },
    };
  }
  const bundle = { ...condition.bundle };
  for (const { slot, model, description } of includedPeripherals) {
    if (model?.status === "published" && !description) {
      bundle[slot] = {
        status: "included",
        modelId: model.id,
        description: model.name,
      };
    }
  }
  return bundle;
}

function desktopSelection(
  data: z.infer<typeof detailSliceSchema>,
  now: number,
) {
  const market = data.desktop;
  if (!market) return;
  const { revision, baseline } = market;
  if (
    revision.desktopId !== data.modelId ||
    revision.status !== "published" ||
    !validateDesktopRevision(data, revision).success
  )
    return;
  const selected = selectDesktopOffers({
    catalog: data,
    now,
    conditions: market.conditions,
    revisions: [revision],
    desktopId: revision.desktopId,
    revision: revision.revision,
  });
  const ranked = rankDesktopOffers(selected.offers);
  const choices = selected.offers.map((entry) => {
    const { condition } = entry;
    return {
      condition: {
        offerId: condition.offerId,
        assembly: condition.assembly,
        operatingSystem: condition.operatingSystem,
        bundle: presentBundle(entry),
        confirmed: Boolean(condition.source),
        warranty: condition.source && condition.warranty,
      },
      readyToUse: evaluateDesktopReadiness(data, revision, condition)
        .readyToUse,
    };
  });
  return {
    ranked,
    desktop: {
      facts: desktopFacts(data, revision, baseline),
      exact: revision.composition.kind === "exact",
      choices,
    },
  };
}

function presentDetail(
  data: z.infer<typeof detailSliceSchema>,
  model: Product,
  now: number,
  quantity: number,
) {
  const images = data.images;
  if (
    images.some((image) =>
      image.kind !== "illustration"
        ? image.modelId !== model.id
        : image.src !== modelThumbnail(model),
    )
  )
    return { status: "invalid-response" } as const;
  const selection = isDesktopModel(model)
    ? desktopSelection(data, now)
    : undefined;
  if (isDesktopModel(model) && !selection)
    return { status: "invalid-response" } as const;
  const ranked =
    selection?.ranked ?? indexOffers(data, now)(model.id, quantity);
  const offers = z
    .array(detailOfferSchema)
    .parse(presentRankedOffers(data, model, now, ranked));
  const variants = data.models
    .filter((item) => isPublishedVariant(item, model.familyId))
    .map(productVariant)
    .sort((a, b) => compareId(a.id, b.id));
  return {
    status: offers.length ? ("available" as const) : ("no-price" as const),
    model: productDisplaySchema.parse(model),
    desktop: selection?.desktop,
    variants,
    images,
    offers,
    identities: ranked.offers.map(offerIdentity),
    offerGroups: groupOffers(ranked, offers),
  };
}

export function createProductDetailQuery(
  { load, clock }: CatalogSource,
  quantity = 1,
) {
  return async (input: unknown) => {
    const request = detailInputSchema.safeParse(input);
    if (!request.success) return { status: "invalid-input" } as const;
    let response: unknown;
    try {
      response = await load({ kind: "detail", ...request.data });
    } catch {
      return { status: "unavailable" } as const;
    }
    const parsed = detailSliceSchema.safeParse(response);
    const { modelId, originModelId } = request.data;
    if (!parsed.success || parsed.data.modelId !== modelId)
      return { status: "invalid-response" } as const;
    const data = parsed.data;
    const model = originModelId
      ? resolveProductVariant(data, request.data)?.model
      : data.models.find((item) => item.id === modelId);
    if (model?.status !== "published") return { status: "not-found" } as const;
    const now = z.date().safeParse(clock());
    if (!now.success) return { status: "invalid-response" } as const;
    return presentDetail(data, model, now.data.getTime(), quantity);
  };
}

import { z } from "zod";
import { compareId } from "./availability";
import { evidenceSchema, presentedBenefits } from "./benefits";
import { presentUnitOffers } from "./present-offer";
import { isPublishedVariant, resolveProductVariant } from "./product-variant";
import {
  modelThumbnail,
  productCatalogSchema,
  productDisplaySchema,
} from "./products";
import { modelSchema, presentedOfferSchema } from "./schemas";
import { detailInputSchema } from "./slices";
import type { ProductCatalog } from "./products";
import type { CatalogSource } from "./read";

type Product = ProductCatalog["models"][number];

export function categoryImages(model: Product) {
  const src = modelThumbnail(model);
  return src
    ? [{ src, source: "KuroTech BR", kind: "illustration", rights: "owned" }]
    : [];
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
const detailSlice = productCatalogSchema.safeExtend({
  evidence: z.array(evidenceSchema).optional(),
  modelId: modelSchema.shape.id,
  images: z.union([z.array(illustration).max(1), z.array(modelImage)]),
});

function variant(model: Product) {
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

function presentDetail(
  data: z.infer<typeof detailSlice>,
  model: Product,
  now: number,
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
  const offers = z
    .array(presentedOfferSchema.extend(presentedBenefits))
    .parse(presentUnitOffers(data, model, now));
  const variants = data.models
    .filter((item) => isPublishedVariant(item, model.familyId))
    .map(variant)
    .sort((a, b) => compareId(a.id, b.id));
  return {
    status: offers.length ? ("available" as const) : ("no-price" as const),
    model: productDisplaySchema.parse(model),
    variants,
    images,
    offers,
  };
}

export function createProductDetailQuery({ load, clock }: CatalogSource) {
  return async (input: unknown) => {
    const request = detailInputSchema.safeParse(input);
    if (!request.success) return { status: "invalid-input" } as const;
    let response: unknown;
    try {
      response = await load({ kind: "detail", ...request.data });
    } catch {
      return { status: "unavailable" } as const;
    }
    const parsed = detailSlice.safeParse(response);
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
    return presentDetail(data, model, now.data.getTime());
  };
}

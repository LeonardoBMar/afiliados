import { z } from "zod";
import { compareId } from "./availability";
import { presentUnitOffers } from "./present-offer";
import { isPublishedVariant, resolveProductVariant } from "./product-variant";
import {
  productCatalogSchema,
  productDisplaySchema,
  productThumbnail,
} from "./products";
import { modelSchema, presentedOfferSchema } from "./schemas";
import { detailInputSchema } from "./slices";
import type { ProductCatalog } from "./products";
import type { CatalogSource } from "./read";

type Product = ProductCatalog["models"][number];

function imageCategory(model: Product) {
  if ("role" in model) return model.role;
  return model.kind === "desktop" ? model.kind : model.category;
}

export function categoryImages(model: Product) {
  const src = productThumbnail(imageCategory(model));
  return src ? [{ src, source: "KuroTech BR", kind: "illustration" }] : [];
}

const imageSchema = z.strictObject({
  src: z.string().startsWith("/"),
  source: z.literal("KuroTech BR"),
  kind: z.literal("illustration"),
});
const detailSlice = productCatalogSchema.safeExtend({
  modelId: modelSchema.shape.id,
  images: z.array(imageSchema).max(1),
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
  if (images.length && images[0]?.src !== categoryImages(model)[0]?.src)
    return { status: "invalid-response" } as const;
  const offers = z
    .array(presentedOfferSchema)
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

"use server";

import { isDevelopment } from "@/lib/env/server";
import { readProduct } from "./dal";
import type { PublishedProduct } from "./dal";

type PreviewResult =
  | { status: "failed" }
  | { status: "unavailable" }
  | {
      status: "ready";
      product: Pick<PublishedProduct, "model" | "images" | "offerGroups">;
    };

export async function readProductPreview(
  modelId: string,
): Promise<PreviewResult> {
  if (!isDevelopment) return { status: "failed" };
  const product = await readProduct(modelId, undefined);
  if (product.status === "unavailable" || product.status === "invalid-response")
    return { status: "failed" };
  if (!("model" in product)) return { status: "unavailable" };
  const { model, images, offerGroups } = product;
  return { status: "ready", product: { model, images, offerGroups } };
}

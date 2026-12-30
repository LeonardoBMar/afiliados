"use server";
import { z } from "zod";
import { isDevelopment } from "@/lib/env/server";
import { developmentCatalog } from "@/server/catalog/development-source";
import { readDemoTower, readResults } from "./dal";
import { createOfferCheck } from "./offers";
import { commercialSchema, previewSchema } from "./result-schemas";
import type { OfferResponse, ResultItem } from "./result-schemas";
export async function checkSearchOffer(input: unknown): Promise<OfferResponse> {
  if (!isDevelopment) return { status: "unavailable", offers: [] };
  return createOfferCheck(developmentCatalog({ journey: "search" }))(input);
}
export async function readLaboratoryTower(): ReturnType<typeof readDemoTower> {
  if (!isDevelopment) return [];
  return readDemoTower();
}

const comparisonRequest = z.strictObject({
  ids: z.array(previewSchema.shape.item).min(1).max(4),
  stores: commercialSchema.shape.stores,
  scenario: commercialSchema.shape.scenario,
});
export async function readComparisonItems(
  input: unknown,
): Promise<ResultItem[]> {
  const parsed = comparisonRequest.safeParse(input);
  if (!isDevelopment || !parsed.success) return [];
  const { ids, ...filters } = parsed.data;
  const results = await Promise.all(
    ids.map((item) => readResults("", { item }, filters)),
  );
  return results.flatMap((result) => result.items);
}

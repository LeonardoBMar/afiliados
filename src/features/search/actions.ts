"use server";
import { isDevelopment } from "@/lib/env/server";
import { developmentCatalog } from "@/server/catalog/development-source";
import { createOfferCheck } from "./offers";
import type { OfferResponse } from "./result-schemas";
export async function checkSearchOffer(input: unknown): Promise<OfferResponse> {
  if (!isDevelopment) return { status: "unavailable", offers: [] };
  return createOfferCheck(developmentCatalog({ journey: "search" }))(input);
}

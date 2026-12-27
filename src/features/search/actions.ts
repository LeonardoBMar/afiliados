"use server";
import { isDevelopment } from "@/lib/env/server";
import { developmentCatalog } from "@/server/catalog/development-source";
import { readDemoTower } from "./dal";
import { createOfferCheck } from "./offers";
import type { OfferResponse } from "./result-schemas";
export async function checkSearchOffer(input: unknown): Promise<OfferResponse> {
  if (!isDevelopment) return { status: "unavailable", offers: [] };
  return createOfferCheck(developmentCatalog({ journey: "search" }))(input);
}
export async function readLaboratoryTower(): ReturnType<typeof readDemoTower> {
  if (!isDevelopment) return [];
  return readDemoTower();
}

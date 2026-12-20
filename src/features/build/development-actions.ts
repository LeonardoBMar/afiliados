"use server";

import { isDevelopment } from "@/lib/env/server";
import { readBuildComparison, readBuildPrices } from "@/features/build/pricing";
import { developmentCatalog } from "@/server/catalog/development-source";

export async function readDevelopmentBuild(input: unknown, previous: unknown) {
  if (!isDevelopment) return { status: "unavailable" } as const;
  return readBuildPrices(
    developmentCatalog({ journey: "build" }),
    input,
    previous,
  );
}

export async function readDevelopmentBuildImpact(
  current: unknown,
  proposed: unknown,
) {
  if (!isDevelopment) return { impact: { compatibility: "unknown" } } as const;
  return readBuildComparison(
    developmentCatalog({ journey: "build" }),
    current,
    proposed,
  );
}

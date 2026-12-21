"use server";

import { isDevelopment } from "@/lib/env/server";
import { developmentCatalog } from "@/server/catalog/development-source";
import { readBuildComparison, readBuildPrices } from "./pricing";

export async function readDevelopmentBuild(
  input: unknown,
  previous: unknown,
): ReturnType<typeof readBuildPrices> {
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
): ReturnType<typeof readBuildComparison> {
  if (!isDevelopment) return { impact: { compatibility: "unknown" } } as const;
  return readBuildComparison(
    developmentCatalog({ journey: "build" }),
    current,
    proposed,
  );
}

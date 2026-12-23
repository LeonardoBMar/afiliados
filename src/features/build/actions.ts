"use server";

import { isDevelopment } from "@/lib/env/server";
import { developmentCatalog } from "@/server/catalog/development-source";
import { readBuildComparison, readBuildPrices } from "./pricing";

export async function readDevelopmentBuild(
  input: unknown,
  previous: unknown,
  detail?: unknown,
): ReturnType<typeof readBuildPrices> {
  if (!isDevelopment) return { status: "unavailable" } as const;
  return readBuildPrices(
    developmentCatalog({ journey: "build", detail }),
    input,
    previous,
  );
}

export async function readDevelopmentBuildImpact(
  current: unknown,
  proposed: unknown,
  detail?: unknown,
): ReturnType<typeof readBuildComparison> {
  if (!isDevelopment) return { impact: { compatibility: "unknown" } } as const;
  return readBuildComparison(
    developmentCatalog({ journey: "build", detail }),
    current,
    proposed,
  );
}

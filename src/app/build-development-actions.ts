"use server";

import { isDevelopment } from "@/lib/env/server";
import { readBuildImpact, readBuildPrices } from "@/features/build/pricing";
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
  if (!isDevelopment) return { compatibility: "unknown" } as const;
  return readBuildImpact(
    developmentCatalog({ journey: "build" }),
    current,
    proposed,
  );
}

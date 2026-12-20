import "server-only";
import { buildSchema, countBuildModels } from "@/features/build/schemas";
import { isDevelopment } from "@/lib/env/server";

export async function developmentBuildCounts() {
  if (!isDevelopment)
    throw new Error("Montagem de teste disponível apenas em desenvolvimento.");
  const { headerBuildSamples } = await import("../../mocks/build");
  return headerBuildSamples().map((sample) =>
    countBuildModels(buildSchema.parse(sample)),
  );
}

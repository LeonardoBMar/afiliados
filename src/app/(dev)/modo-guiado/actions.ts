"use server";
import { readWorkbenchCompatibility } from "@/features/build/actions";
import { reviewImport } from "@/features/build/recommendation-import";
import { guidedDemoScenarioSchema } from "@/features/guided-setup/schemas";
import { isDevelopment } from "@/lib/env/server";
import { developmentCatalog } from "@/server/catalog/development-source";

export async function readImport(
  input: unknown,
  reference: unknown,
  current: unknown,
): ReturnType<typeof reviewImport> {
  if (!isDevelopment) return;
  const scenario = guidedDemoScenarioSchema.safeParse(input).data;
  if (!scenario) return;
  return reviewImport(
    {
      source: developmentCatalog({
        journey: "guided",
        scenario,
        stage: "exit",
      }),
      prices: developmentCatalog({ journey: "build" }),
      diagnose: readWorkbenchCompatibility,
    },
    reference,
    current,
  );
}

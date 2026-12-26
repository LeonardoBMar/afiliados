"use server";
import { readWorkbenchCompatibility } from "@/features/build/actions";
import { readRecommendationImport } from "@/features/build/recommendation-import";
import { buildSchema, recommendationChanges } from "@/features/build/schemas";
import { conflictDescriptions } from "@/features/build/workbench-diagnosis";
import { guidedDemoScenarioSchema } from "@/features/guided-setup/schemas";
import { isDevelopment } from "@/lib/env/server";
import { developmentCatalog } from "@/server/catalog/development-source";

export async function readImport(
  input: unknown,
  reference: unknown,
  current: unknown,
): ReturnType<typeof readRecommendationImport> {
  if (!isDevelopment) return;
  const scenario = guidedDemoScenarioSchema.safeParse(input).data;
  const base = buildSchema.safeParse(current).data;
  if (!scenario || !base) return;
  const result = await readRecommendationImport(
    developmentCatalog({ journey: "guided", scenario, stage: "exit" }),
    reference,
    base,
    developmentCatalog({ journey: "build" }),
  );
  if (!result) return;
  const { items } = recommendationChanges(base, result.command.items);
  const report = await readWorkbenchCompatibility({ ...base, items });
  if (!report) return;
  if (!report.summary.conflicts) return result;
  return {
    ...result,
    impact: {
      ...result.impact,
      compatibility: "conflict" as const,
      conflicts: conflictDescriptions(report),
    },
  };
}

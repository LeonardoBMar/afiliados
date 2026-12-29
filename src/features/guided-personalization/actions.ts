"use server";
import { readWorkbenchCompatibility } from "@/features/build/actions";
import { reviewDesktopImport } from "@/features/build/desktop-import";
import { partChoiceSchema } from "@/features/build/part-selection";
import { reviewImport } from "@/features/build/recommendation-import";
import { recordSchema } from "@/features/build/stored-record";
import { desktopImportReferenceSchema } from "@/features/catalog/recommendation-reference";
import { readGuidedParts } from "@/features/guided-setup/actions";
import { guidedDemoScenarioSchema } from "@/features/guided-setup/schemas";
import { isDevelopment } from "@/lib/env/server";
import {
  developmentCatalog,
  loadDesktopImport,
} from "@/server/catalog/development-source";

export async function readImport(
  input: unknown,
  reference: unknown,
  current: unknown,
): ReturnType<typeof reviewImport> {
  if (!isDevelopment) return;
  const scenario = guidedDemoScenarioSchema.safeParse(input).data;
  if (!scenario) return;
  const services = {
    prices: developmentCatalog({ journey: "build" }),
    diagnose: readWorkbenchCompatibility,
  };
  const desktop = desktopImportReferenceSchema.safeParse(reference).data;
  if (desktop) {
    const base = recordSchema
      .partial({ updatedAt: true })
      .safeParse(current).data;
    if (!base) return;
    const snapshot = await loadDesktopImport(
      desktop.origin,
      scenario,
      desktop.offerId,
    );
    if (!snapshot) return;
    return reviewDesktopImport(services, desktop, base, snapshot);
  }
  return reviewImport(
    {
      ...services,
      source: developmentCatalog({
        journey: "guided",
        scenario,
        stage: "exit",
      }),
    },
    reference,
    current,
  );
}

export async function readExchange(
  input: unknown,
  current: unknown,
  choice: unknown,
): ReturnType<typeof reviewImport> {
  if (
    !isDevelopment ||
    !input ||
    typeof input !== "object" ||
    !("scenario" in input) ||
    !partChoiceSchema.safeParse(choice).success ||
    !recordSchema.partial({ updatedAt: true }).safeParse(current).success
  )
    return;
  const reference = await readGuidedParts(input);
  if (!reference) return;
  return readImport(input.scenario, { ...reference, choice }, current);
}

"use server";
import { readWorkbenchCompatibility } from "@/features/build/actions";
import {
  compareDesktopParts,
  reviewDesktopImport,
} from "@/features/build/desktop-import";
import { recordSchema } from "@/features/build/stored-record";
import { readDesktopConversion } from "@/features/product/dal";
import { isDevelopment } from "@/lib/env/server";
import { developmentCatalog } from "@/server/catalog/development-source";
export async function compareParts(
  input: unknown,
  scenario: unknown,
): ReturnType<typeof compareDesktopParts> {
  if (!isDevelopment) return;
  const quote = await readDesktopConversion(input, scenario);
  if (!quote) return;
  const { reference, desktop } = quote;
  return compareDesktopParts(
    developmentCatalog({ journey: "build" }),
    reference.origin,
    desktop,
  );
}
export async function prepareDesktop(
  input: unknown,
  scenario: unknown,
  current: unknown,
): ReturnType<typeof reviewDesktopImport> {
  if (!isDevelopment) return;

  const base = recordSchema
    .partial({ updatedAt: true })
    .safeParse(current).data;
  if (!base) return;
  const quote = await readDesktopConversion(input, scenario);
  if (!quote) return;
  const { desktop, reference } = quote;
  return reviewDesktopImport(
    {
      prices: developmentCatalog({ journey: "build" }),
      diagnose: readWorkbenchCompatibility,
    },
    reference,
    base,
    desktop,
  );
}

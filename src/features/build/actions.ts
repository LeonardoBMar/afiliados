"use server";

import { z } from "zod";
import { evaluateBuildCompatibility } from "@/features/catalog/build-evaluation";
import { inclusionSchema } from "@/features/catalog/composition";
import { productDisplaySchema } from "@/features/catalog/products";
import { isDevelopment } from "@/lib/env/server";
import {
  developmentCatalog,
  loadWorkbench,
} from "@/server/catalog/development-source";
import { readBuildComparison, readBuildPrices } from "./pricing";
import { buildSchema } from "./schemas";
import type { BuildItem } from "./schemas";

const sliceSchema = z.strictObject({
  models: z.array(productDisplaySchema),
  inclusions: inclusionSchema,
});

function selectedComponents(
  selection: BuildItem[],
  models: z.infer<typeof sliceSchema>["models"],
) {
  const byId = new Map(models.map((model) => [model.id, model]));
  const items = [];
  for (const { modelId, kind, quantity } of selection) {
    const model = byId.get(modelId);
    if (!model || model.status !== "published") return null;
    if ("role" in model) {
      if (kind !== "component") return null;
      items.push({ model, quantity });
    } else if (kind !== model.kind) return null;
  }
  return items;
}

export async function readWorkbenchCompatibility(
  input: unknown,
): Promise<ReturnType<typeof evaluateBuildCompatibility> | null> {
  if (!isDevelopment) return null;
  const build = buildSchema.safeParse(input);
  if (!build.success) return null;
  const selection = build.data.items;
  if (!selection.length) return evaluateBuildCompatibility({ items: [] });
  try {
    const { models, inclusions } = sliceSchema.parse(
      await loadWorkbench(selection.map(({ modelId }) => modelId)),
    );
    const items = selectedComponents(selection, models);
    if (!items) return null;
    return evaluateBuildCompatibility({ items, inclusions });
  } catch {
    return null;
  }
}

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

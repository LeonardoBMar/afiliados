"use server";

import { z } from "zod";
import { evaluateBuildCompatibility } from "@/features/catalog/build-evaluation";
import { inclusionSchema } from "@/features/catalog/composition";
import { productDisplaySchema } from "@/features/catalog/products";
import {
  configurationSchema,
  peripheralCategorySchema,
} from "@/features/catalog/schemas";
import { isDevelopment } from "@/lib/env/server";
import {
  developmentCatalog,
  loadPublishedConfiguration,
  loadWorkbench,
} from "@/server/catalog/development-source";
import { buildPosition } from "./position";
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
  const identities = [];
  for (const { modelId, kind, quantity } of selection) {
    const model = byId.get(modelId);
    if (!model || model.status !== "published") continue;
    const position =
      "role" in model
        ? buildPosition(
            kind,
            model.role,
            "subcategory" in model ? model.subcategory : undefined,
          )
        : buildPosition(kind);
    const category =
      "category" in model
        ? peripheralCategorySchema.safeParse(model.category).data
        : undefined;
    identities.push({ modelId, name: model.name, position, category });
    if ("role" in model) {
      if (kind !== "component") return null;
      items.push({ model, quantity });
    } else if (kind !== model.kind) return null;
  }
  return { items, identities };
}

type Diagnosis = ReturnType<typeof evaluateBuildCompatibility> &
  Pick<NonNullable<ReturnType<typeof selectedComponents>>, "identities">;
export async function readWorkbenchCompatibility(
  input: unknown,
): Promise<Diagnosis | null> {
  if (!isDevelopment) return null;
  const build = buildSchema.safeParse(input);
  if (!build.success) return null;
  const selection = build.data.items;

  try {
    const { models, inclusions } = sliceSchema.parse(
      await loadWorkbench(selection.map(({ modelId }) => modelId)),
    );
    const resolved = selectedComponents(selection, models);
    if (!resolved || (selection.length && !resolved.identities.length))
      return null;
    const { identities, items } = resolved;
    const result = evaluateBuildCompatibility({ items, inclusions });
    if (identities.length !== selection.length) {
      result.summary.partial = true;
      if (result.summary.status === "satisfied")
        result.summary.status = "unverified";
    }
    return { ...result, identities };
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

type RecommendedBuild =
  | { status: "unavailable" }
  | {
      status: "available";
      items: BuildItem[];
      knownCents: number;
      pending: number;
    };
export async function readRecommendedBuild(
  input: unknown,
): Promise<RecommendedBuild> {
  const unavailable = { status: "unavailable" } as const;
  if (!isDevelopment) return unavailable;
  const build = buildSchema.safeParse(input).data;
  if (!build?.origin) return unavailable;
  const { id, revision } = build.origin;
  try {
    const tower = configurationSchema.parse(
      await loadPublishedConfiguration(id, revision),
    );
    const previous = new Map(build.items.map((item) => [item.modelId, item]));
    const items = tower.items.map<BuildItem>((part) => {
      const current = previous.get(part.modelId);
      return current?.kind === "component" && current.quantity === part.quantity
        ? current
        : { ...part, kind: "component", mode: "buy" };
    });
    const optional = build.items.filter((item) => item.kind !== "component");
    const prices = await readBuildPrices(
      developmentCatalog({ journey: "build" }),
      { ...build, items: [...items, ...optional] },
    );
    if (
      prices.status !== "available" ||
      prices.evidence?.id !== id ||
      prices.evidence.revision !== revision
    )
      return unavailable;
    const { knownCents, pending } = prices.pc;
    return { status: "available", items, knownCents, pending };
  } catch {
    return unavailable;
  }
}

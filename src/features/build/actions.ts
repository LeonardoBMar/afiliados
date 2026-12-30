"use server";

import { z } from "zod";
import { evaluateBuildCompatibility } from "@/features/catalog/build-evaluation";
import { inclusionSchema } from "@/features/catalog/composition";
import {
  demandSchema,
  powerScenarioSchema,
} from "@/features/catalog/power-demand";
import { productDisplaySchema } from "@/features/catalog/products";
import {
  catalogItemSchema,
  configurationSchema,
  peripheralCategorySchema,
} from "@/features/catalog/schemas";
import { technicalSourceSchema } from "@/features/catalog/specifications";
import { isDevelopment } from "@/lib/env/server";
import {
  developmentCatalog,
  loadDesktopImport,
  loadPublishedConfiguration,
  loadWorkbench,
} from "@/server/catalog/development-source";
import { planSelection } from "./part-selection";
import { buildPosition } from "./position";
import { readBuildComparison, readBuildPrices } from "./pricing";
import { buildSchema, restoreComponents } from "./schemas";
import { evidenceFor } from "./workbench-evidence";
import type { BuildItem } from "./schemas";
import type { PartAssessment } from "@/features/catalog/part-assessment";

const workbenchSchema = z.object({
  models: z.array(productDisplaySchema),
  power: z.strictObject({
    scenario: powerScenarioSchema,
    components: z.record(catalogItemSchema.shape.modelId, demandSchema),
    accessories: z.record(
      catalogItemSchema.shape.modelId,
      z.discriminatedUnion("supply", [
        z.strictObject({
          supply: z.literal("pc"),
          source: technicalSourceSchema,
          demand: demandSchema.optional(),
        }),
        z.strictObject({
          supply: z.literal("external"),
          source: technicalSourceSchema,
        }),
      ]),
    ),
  }),
});
type WorkbenchData = z.infer<typeof workbenchSchema> & {
  inclusions: Awaited<ReturnType<typeof loadWorkbench>>["inclusions"];
};
async function workbenchData(ids: string[]): Promise<WorkbenchData> {
  const data = await loadWorkbench(ids);
  return { ...workbenchSchema.parse(data), inclusions: data.inclusions };
}

function workbenchIdentity(
  model: WorkbenchData["models"][number],
  kind: BuildItem["kind"],
) {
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
  return { modelId: model.id, name: model.name, position, category };
}

function selectedComponents(
  selection: BuildItem[],
  { models, power }: WorkbenchData,
) {
  const byId = new Map(models.map((model) => [model.id, model]));
  const items = [];
  const accessories = [];
  const identities = [];
  for (const { modelId, kind, quantity } of selection) {
    const model = byId.get(modelId);
    if (!model || model.status !== "published") continue;
    identities.push(workbenchIdentity(model, kind));
    if ("role" in model) {
      if (kind !== "component") return null;
      items.push({ model, quantity, demand: power.components[modelId] });
      continue;
    }
    if (kind !== model.kind) return null;
    const supply = power.accessories[modelId];
    if (kind === "accessory" && supply?.supply === "pc")
      accessories.push({
        model: { id: modelId, role: kind },
        quantity,
        supplySource: supply.source,
        demand: supply.demand,
      });
  }
  return { items, identities, accessories };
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
    return diagnose(
      selection,
      await workbenchData(selection.map(({ modelId }) => modelId)),
    );
  } catch {
    return null;
  }
}

function diagnose(selection: BuildItem[], data: WorkbenchData) {
  const { scenario } = data.power;
  const inclusions = inclusionSchema.parse(
    data.inclusions(new Set(selection.map((item) => item.modelId))),
  );
  const resolved = selectedComponents(selection, data);
  if (!resolved || (selection.length && !resolved.identities.length))
    return null;
  const { identities, items, accessories } = resolved;
  const result = evaluateBuildCompatibility({
    items,
    inclusions,
    scenario,
    accessories: items.length ? accessories : [],
  });
  if (identities.length !== selection.length) {
    result.summary.partial = true;
    if (result.summary.status === "satisfied")
      result.summary.status = "unverified";
  }
  return { ...result, identities };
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
    const desktop = build.origin.kind === "desktop";
    const tower = desktop
      ? await loadDesktopImport(build.origin)
      : configurationSchema.parse(
          await loadPublishedConfiguration(id, revision),
        );
    if (!tower) return unavailable;
    const items = restoreComponents(build.items, tower.items);
    const optional = build.items.filter((item) => item.kind !== "component");
    const prices = await readBuildPrices(
      developmentCatalog({ journey: "build" }),
      { ...build, items: [...items, ...optional] },
    );
    if (prices.status !== "available" || !matchesOrigin(prices, build.origin))
      return unavailable;
    const { knownCents, pending } = prices.pc;
    return { status: "available", items, knownCents, pending };
  } catch {
    return unavailable;
  }
}
const candidatesSchema = z.object({
  build: buildSchema,
  ids: z.array(catalogItemSchema.shape.modelId).max(128),
  quantity: catalogItemSchema.shape.quantity,
  target: catalogItemSchema.shape.modelId.optional(),
});
export async function readCandidateAssessments(
  build: unknown,
  ids: unknown,
  quantity: unknown,
  target?: unknown,
): Promise<Record<string, PartAssessment> | null> {
  if (!isDevelopment) return null;
  const parsed = candidatesSchema.safeParse({ build, ids, quantity, target });
  if (!parsed.success) return null;
  const request = parsed.data;
  try {
    const selected = request.build.items;
    const all = [
      ...new Set([...request.ids, ...selected.map((item) => item.modelId)]),
    ];
    const data = await workbenchData(all);
    const { models } = data;
    const resolved = selectedComponents(selected, data);
    if (!resolved) return null;
    const positions = new Map(
      resolved.identities.map((i) => [i.modelId, i.position]),
    );
    const candidates = new Set(request.ids);
    const results: Record<string, PartAssessment> = {};
    for (const model of models.filter(
      (item) => item.status === "published" && candidates.has(item.id),
    )) {
      if (!("role" in model)) continue;
      const proposal = planSelection(
        request.build,
        {
          id: model.id,
          role: model.role,
          subcategory: model.role === "cooling" ? model.subcategory : undefined,
          quantity: request.quantity,
          target: request.target,
        },
        (id) => positions.get(id),
        { clock: () => new Date(), assessment: unknownAssessment },
      );
      const next =
        proposal.status === "confirmation"
          ? proposal.proposedBuild
          : proposal.build;
      results[model.id] = assessCandidate(diagnose(next.items, data), model.id);
    }
    return results;
  } catch {
    return null;
  }
}
const unknownAssessment: PartAssessment = {
  status: "unknown",
  evidence: "Sem avaliação completa para este conjunto.",
};
function assessCandidate(report: Diagnosis | null, id: string): PartAssessment {
  if (!report) return unknownAssessment;
  const checks = report.occurrences.filter((c) => c.modelIds.includes(id));
  const conflict = checks.find((c) => c.status === "conflict");
  if (conflict) {
    const { value, source } = evidenceFor(conflict, report) ?? {};
    return {
      status: "conflict",
      evidence:
        [value, source].filter(Boolean).join(" ") ||
        "Conflito comprovado na montagem proposta. Confira o diagnóstico da Bancada.",
    };
  }
  if (checks.some((c) => c.status === "attention"))
    return {
      status: "attention",
      evidence: "Há condições a conferir na montagem proposta.",
    };
  if (
    !report.summary.partial &&
    report.composition.complete &&
    report.summary.status === "satisfied" &&
    checks.length
  )
    return {
      status: "compatible",
      evidence: "Requisitos aplicáveis atendidos na montagem proposta.",
    };
  return unknownAssessment;
}

function matchesOrigin(
  prices: Extract<
    Awaited<ReturnType<typeof readBuildPrices>>,
    { status: "available" }
  >,
  origin: NonNullable<ReturnType<typeof buildSchema.parse>["origin"]>,
) {
  if (origin.kind === "desktop")
    return (
      prices.desktopOrigin?.verified &&
      prices.desktopOrigin.slug === origin.id &&
      prices.desktopOrigin.revision === origin.revision
    );
  return (
    prices.evidence?.id === origin.id &&
    prices.evidence.revision === origin.revision
  );
}

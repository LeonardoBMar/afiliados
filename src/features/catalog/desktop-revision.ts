import { z } from "zod";
import { hasUniqueValues } from "@/lib/unique-values";
import { compareId } from "./availability";
import { desktopRevisionSchema } from "./desktop-composition";
import {
  catalogItemSchema,
  modelSchema,
  profileKey,
  usageEvidenceSchema,
} from "./schemas";
import type {
  DesktopCompositionGap,
  DesktopCompositionItem,
  DesktopRevision,
} from "./desktop-composition";

const text = modelSchema.shape.id;
const positive = catalogItemSchema.shape.quantity;
const benchmarkFields = ["game", "priority", "resolution"] as const;

export const desktopRevisionEvidenceSchema = z
  .strictObject({
    desktopId: text,
    revision: positive,
    profiles: z
      .array(usageEvidenceSchema)
      .min(1)
      .refine(
        (profiles) => hasUniqueValues(profiles.map(profileKey)),
        "Perfil duplicado na evidência da revisão",
      ),
  })
  .superRefine(validateEvidenceBenchmarks);

export type DesktopRevisionEvidence = z.infer<
  typeof desktopRevisionEvidenceSchema
>;
export type DesktopTechnicalChange =
  "composition-kind" | "items" | "gaps" | "inclusions";

function benchmarkMatchesEvidence(
  evidence: { desktopId: string; revision: number },
  profile: Extract<z.infer<typeof usageEvidenceSchema>, { game: string }>,
) {
  const { benchmark } = profile;
  if (!benchmark) return true;
  if (
    benchmark.configurationId !== evidence.desktopId ||
    benchmark.revision !== evidence.revision ||
    benchmarkFields.some((field) => benchmark[field] !== profile[field])
  )
    return false;
  if (profile.preset !== undefined && benchmark.preset !== profile.preset)
    return false;
  return (
    profile.gameVersion === undefined ||
    benchmark.gameVersion === profile.gameVersion
  );
}

function validateEvidenceBenchmarks(
  evidence: {
    desktopId: string;
    revision: number;
    profiles: z.infer<typeof usageEvidenceSchema>[];
  },
  ctx: z.RefinementCtx,
) {
  evidence.profiles.forEach((profile, index) => {
    if (profile.purpose === "study-work") return;
    if (!benchmarkMatchesEvidence(evidence, profile)) {
      ctx.addIssue({
        code: "custom",
        path: ["profiles", index, "benchmark"],
        message: "Medição incompatível com o PC, a revisão ou o perfil",
      });
    }
  });
}

function canonicalItems(items: readonly DesktopCompositionItem[]) {
  return [...items]
    .sort(
      (a, b) => compareId(a.role, b.role) || compareId(a.modelId, b.modelId),
    )
    .map(({ role, modelId, quantity, hardwareRevision }) => [
      role,
      modelId,
      quantity,
      hardwareRevision ?? null,
    ]);
}

export function sameDesktopItems(
  left: readonly DesktopCompositionItem[],
  right: readonly DesktopCompositionItem[],
) {
  return (
    JSON.stringify(canonicalItems(left)) ===
    JSON.stringify(canonicalItems(right))
  );
}

function canonicalGaps(gaps: readonly DesktopCompositionGap[]) {
  return [...gaps]
    .sort((a, b) => compareId(a.role, b.role))
    .map(({ role, kind, summary }) => [role, kind, summary ?? null]);
}

function canonicalInclusions(inclusions: DesktopRevision["inclusions"]) {
  return [
    inclusions?.graphics
      ? [
          inclusions.graphics.cpu.id,
          inclusions.graphics.cpu.hardwareRevision ?? null,
          inclusions.graphics.motherboard.id,
          inclusions.graphics.motherboard.hardwareRevision ?? null,
          inclusions.graphics.usable,
        ]
      : null,
    inclusions?.cooling
      ? [
          inclusions.cooling.cpu.id,
          inclusions.cooling.cpu.hardwareRevision ?? null,
          inclusions.cooling.adequate,
        ]
      : null,
  ];
}

export function compareDesktopRevisions(
  previousInput: unknown,
  candidateInput: unknown,
) {
  const previous = desktopRevisionSchema.parse(previousInput);
  const candidate = desktopRevisionSchema.parse(candidateInput);
  if (previous.desktopId !== candidate.desktopId) {
    return {
      status: "different-variant",
      requiresNewRevision: false,
      changes: [] as DesktopTechnicalChange[],
    } as const;
  }
  const changes: DesktopTechnicalChange[] = [];
  if (previous.composition.kind !== candidate.composition.kind)
    changes.push("composition-kind");
  if (
    !sameDesktopItems(previous.composition.items, candidate.composition.items)
  )
    changes.push("items");
  if (
    JSON.stringify(canonicalGaps(previous.composition.gaps)) !==
    JSON.stringify(canonicalGaps(candidate.composition.gaps))
  )
    changes.push("gaps");
  if (
    JSON.stringify(canonicalInclusions(previous.inclusions)) !==
    JSON.stringify(canonicalInclusions(candidate.inclusions))
  )
    changes.push("inclusions");

  return changes.length
    ? ({ status: "changed", requiresNewRevision: true, changes } as const)
    : ({ status: "unchanged", requiresNewRevision: false, changes } as const);
}

export function isRevisionEvidenceValid(
  evidenceInput: unknown,
  currentInput: unknown,
  baselineInput: unknown,
) {
  const evidence = desktopRevisionEvidenceSchema.safeParse(evidenceInput);
  const current = desktopRevisionSchema.safeParse(currentInput);
  if (!evidence.success || !current.success) return false;
  if (
    evidence.data.desktopId !== current.data.desktopId ||
    evidence.data.revision !== current.data.revision
  )
    return false;
  const baseline = desktopRevisionSchema.safeParse(baselineInput);
  if (
    !baseline.success ||
    baseline.data.desktopId !== evidence.data.desktopId ||
    baseline.data.revision !== evidence.data.revision
  )
    return false;
  return (
    compareDesktopRevisions(baseline.data, current.data).status === "unchanged"
  );
}

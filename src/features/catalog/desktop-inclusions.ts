import { compareId } from "./availability";
import { desktopRevisionContextSchema } from "./desktop-composition";
import { checkMemorySlotCompatibility } from "./memory-slot-compatibility";
import type { ProductCatalog } from "./products";
import type { Catalog, Model } from "./schemas";

export type DesktopPendingReason =
  | "integrated-graphics-evidence-missing"
  | "graphics-missing"
  | "included-cooler-adequacy-missing"
  | "cpu-cooler-inclusion-unknown"
  | "cooling-missing"
  | "memory-kit-evidence-missing"
  | "motherboard-memory-slots-unknown"
  | "insufficient-memory-slots"
  | "unconfirmed-component"
  | "variable-component"
  | "missing-component";

export type DesktopPendingVerification = {
  area: Model["role"];
  reason: DesktopPendingReason;
};

type ComponentModel = Catalog["models"][number];
type ProcessorModel = Extract<ComponentModel, { role: "cpu" }>;
function graphicsPending(
  missing: readonly Model["role"][],
  cpu: ProcessorModel | undefined,
  gapRoles: ReadonlySet<Model["role"]>,
): DesktopPendingVerification[] {
  if (!missing.includes("graphics") || gapRoles.has("graphics")) return [];
  return [
    {
      area: "graphics",
      reason: cpu?.included.includes("graphics")
        ? "integrated-graphics-evidence-missing"
        : "graphics-missing",
    },
  ];
}

function coolingPending(
  missing: readonly Model["role"][],
  cpu: ProcessorModel | undefined,
  gapRoles: ReadonlySet<Model["role"]>,
): DesktopPendingVerification[] {
  if (!missing.includes("cooling") || gapRoles.has("cooling")) return [];
  const state = cpu?.technical.cooler.state;
  if (state === "present") {
    return [{ area: "cooling", reason: "included-cooler-adequacy-missing" }];
  }
  if (state === "unknown") {
    return [{ area: "cooling", reason: "cpu-cooler-inclusion-unknown" }];
  }
  return [{ area: "cooling", reason: "cooling-missing" }];
}

function memoryPending(
  slotCheck: ReturnType<typeof checkMemorySlotCompatibility>,
  requiredSlots: number | undefined,
  hasMemory: boolean,
): DesktopPendingVerification[] {
  const issues: DesktopPendingVerification[] = [];
  if (hasMemory && requiredSlots === undefined) {
    issues.push({ area: "memory", reason: "memory-kit-evidence-missing" });
  }
  if (slotCheck.status === "conflict") {
    issues.push({ area: "memory", reason: "insufficient-memory-slots" });
    return issues;
  }
  const slots = slotCheck.motherboard?.memorySlots;
  if (
    slotCheck.status === "unverified" &&
    slotCheck.motherboard &&
    (!slots || !("value" in slots))
  ) {
    issues.push({
      area: "memory",
      reason: "motherboard-memory-slots-unknown",
    });
  }
  return issues;
}

export function evaluateDesktopInclusions(
  catalog: ProductCatalog,
  input: unknown,
) {
  const { revision, cpu, composition, occupancy, selection } =
    desktopRevisionContextSchema(catalog).parse(input);
  const slotCheck = checkMemorySlotCompatibility(selection);
  const gapRoles = new Set(revision.composition.gaps.map((gap) => gap.role));
  const pendingVerifications: DesktopPendingVerification[] = [
    ...revision.composition.gaps.map((gap) => ({
      area: gap.role,
      reason:
        gap.kind === "variable"
          ? ("variable-component" as const)
          : ("unconfirmed-component" as const),
    })),
    ...composition.missing.flatMap((role) =>
      role === "graphics" || role === "cooling" || gapRoles.has(role)
        ? []
        : [{ area: role, reason: "missing-component" as const }],
    ),
    ...graphicsPending(composition.missing, cpu, gapRoles),
    ...coolingPending(composition.missing, cpu, gapRoles),
    ...memoryPending(
      slotCheck,
      occupancy.requiredSlots,
      selection.memory.length > 0,
    ),
  ].sort((a, b) => compareId(a.area, b.area) || compareId(a.reason, b.reason));

  return {
    parsedRevision: revision,
    desktopId: revision.desktopId,
    revision: revision.revision,
    compositionKind: revision.composition.kind,
    composition,
    memory: {
      items: occupancy.memory,
      requiredSlots: occupancy.requiredSlots,
      totalGb: occupancy.totalGb,
      slotCheck,
    },
    pendingVerifications,
  };
}

import { z } from "zod";
import { UnsafeTotalError } from "@/features/catalog/availability";
import { revisionKey } from "@/features/catalog/desktop-composition";
import { desktopDeliveryReadiness } from "@/features/catalog/desktop-readiness";
import { desktopRevisionEvidenceSchema } from "@/features/catalog/desktop-revision";
import { CatalogReadError } from "@/features/catalog/read";
import { coversRequiredRoles, providedRoles } from "@/features/catalog/schemas";
import { hasUniqueValues } from "@/lib/unique-values";
import type {
  DesktopComposition,
  DesktopRevision,
} from "@/features/catalog/desktop-composition";
import type {
  DesktopAssembly,
  DesktopBundleContents,
  DesktopOperatingSystem,
} from "@/features/catalog/desktop-offer-conditions";
import type {
  DesktopReadinessReason,
  DesktopReadinessResult,
} from "@/features/catalog/desktop-readiness";
import type { DesktopRevisionEvidence } from "@/features/catalog/desktop-revision";
import type { Model } from "@/features/catalog/schemas";

export const desktopLimitationSchema = z.enum([
  "requires-internal-installation",
  "os-absent",
  "os-requires-setup",
  "bundle-contents-unconfirmed",
]);
export type GuidedDesktopLimitation = z.infer<typeof desktopLimitationSchema>;

export const modalityFailureReasonSchema = z.enum([
  "timeout",
  "offline",
  "service-unavailable",
  "invalid-response",
  "rejected",
]);
export type ModalitySourceFailureReason = z.infer<
  typeof modalityFailureReasonSchema
>;

export class ModalitySourceError extends Error {
  readonly reason: ModalitySourceFailureReason;

  constructor(
    message: string,
    reason: ModalitySourceFailureReason = "invalid-response",
  ) {
    super(message);
    this.name = "ModalitySourceError";
    this.reason = reason;
  }
}

function classifyExpectedModalityError(
  error: unknown,
): ModalitySourceFailureReason | undefined {
  if (error instanceof ModalitySourceError) return error.reason;
  if (error instanceof CatalogReadError) return "service-unavailable";
  if (error instanceof z.ZodError) return "invalid-response";
  if (error instanceof UnsafeTotalError) {
    return "invalid-response";
  }
  return undefined;
}

export function runIsolatedModality<T>(
  evaluate: () => T,
): T | { status: "error"; reason: ModalitySourceFailureReason } {
  try {
    return evaluate();
  } catch (error: unknown) {
    const reason = classifyExpectedModalityError(error);
    if (!reason) throw error;
    return { status: "error", reason };
  }
}

export function indexDesktopRevisionEvidence(
  revisions: readonly DesktopRevision[],
  evidenceInput: readonly DesktopRevisionEvidence[],
) {
  const validRevisions = new Set(revisions.map(revisionKey));
  const byRevision = new Map<string, DesktopRevisionEvidence>();
  for (const raw of evidenceInput) {
    const parsed = desktopRevisionEvidenceSchema.parse(raw);
    const key = revisionKey(parsed);
    if (!validRevisions.has(key)) {
      throw new ModalitySourceError(
        "Evidência aponta para revisão inexistente do PC",
        "invalid-response",
      );
    }
    if (byRevision.has(key)) {
      throw new ModalitySourceError(
        "Evidência duplicada para a mesma revisão do PC",
        "invalid-response",
      );
    }
    byRevision.set(key, parsed);
  }
  return byRevision;
}

type PricedPartsItem = {
  model: Pick<Model, "id" | "role" | "included">;
  offers: readonly { id: string; pixCents: number }[];
};

type DesktopDeliveryCandidate = {
  compositionKind: DesktopComposition["kind"];
  assembly: DesktopAssembly;
  operatingSystem: DesktopOperatingSystem;
  bundle: DesktopBundleContents;
  readyToUse: boolean;
  readinessReasons: readonly DesktopReadinessReason[];
  requiresInternalInstallation: boolean;
  limitations: readonly GuidedDesktopLimitation[];
};

export function computeVerifiedPartsTotal(
  items: readonly PricedPartsItem[],
): number | undefined {
  if (!hasUniqueValues(items.map((item) => item.model.id))) return undefined;
  const offerIds = items.flatMap(({ offers }) => offers.map(({ id }) => id));
  if (!hasUniqueValues(offerIds)) return undefined;
  const roles = items.flatMap((item) => providedRoles(item.model));
  if (!coversRequiredRoles(roles)) return undefined;
  let total = 0;
  for (const item of items) {
    const [cheapest, ...alternatives] = item.offers;
    if (!cheapest) return undefined;
    if (alternatives.some((offer) => offer.pixCents < cheapest.pixCents))
      return undefined;
    total += cheapest.pixCents;
    if (!Number.isSafeInteger(total)) return undefined;
  }
  return total;
}

function sameUniqueSet(actual: readonly string[], expected: readonly string[]) {
  if (actual.length !== expected.length || !hasUniqueValues(actual))
    return false;
  return expected.every((value) => actual.includes(value));
}

export function classifyGuidedDesktopDelivery({
  readyToUse,
  reasons,
}: Pick<DesktopReadinessResult, "readyToUse" | "reasons">) {
  const limitations: GuidedDesktopLimitation[] = [];
  const requiresInternalInstallation = reasons.includes(
    "mandatory-internal-installation",
  );
  if (requiresInternalInstallation)
    limitations.push("requires-internal-installation");
  if (reasons.includes("os-absent")) limitations.push("os-absent");
  if (reasons.includes("os-not-usable")) limitations.push("os-requires-setup");
  if (reasons.includes("bundle-contents-unconfirmed"))
    limitations.push("bundle-contents-unconfirmed");
  return {
    readyToUse,
    readinessReasons: reasons,
    requiresInternalInstallation,
    limitations,
  };
}

function isGuidedAssemblyValid(assembly: DesktopAssembly) {
  if (assembly.status === "separate-parts" || assembly.status === "unconfirmed")
    return false;
  return (
    assembly.status !== "partial-assembly" ||
    assembly.pendingInstallations.length > 0
  );
}

export function isGuidedOsValid(
  assembly: DesktopAssembly,
  operatingSystem: DesktopOperatingSystem,
) {
  if (
    operatingSystem.installed === "unknown" ||
    operatingSystem.license === "unknown"
  )
    return false;
  if (assembly.status === "without-os")
    return operatingSystem.installed === "absent";
  if (assembly.status === "configured") {
    return (
      operatingSystem.installed === "present" &&
      operatingSystem.usability === "usable"
    );
  }
  return (
    operatingSystem.installed !== "present" ||
    operatingSystem.usability !== "unknown"
  );
}

export function isGuidedDesktopDeliveryCoherent(
  candidate: DesktopDeliveryCandidate,
) {
  if (candidate.compositionKind !== "exact") return false;
  if (
    !isGuidedAssemblyValid(candidate.assembly) ||
    !isGuidedOsValid(candidate.assembly, candidate.operatingSystem)
  )
    return false;
  const expected = classifyGuidedDesktopDelivery(
    desktopDeliveryReadiness(candidate),
  );
  return (
    candidate.readyToUse === expected.readyToUse &&
    candidate.requiresInternalInstallation ===
      expected.requiresInternalInstallation &&
    sameUniqueSet(candidate.readinessReasons, expected.readinessReasons) &&
    sameUniqueSet(candidate.limitations, expected.limitations)
  );
}

export const commercialAdditionalCostSchema = z.enum([
  "assembly",
  "operating-system-license",
  "shipping",
  "monitor",
  "keyboard",
  "mouse",
]);

type CommercialAdditionalCostKey = z.infer<
  typeof commercialAdditionalCostSchema
>;

type CommercialCostItemKey = "hardware" | CommercialAdditionalCostKey;

type DesktopCommercialContext = {
  assembly: DesktopAssembly;
  operatingSystem: DesktopOperatingSystem;
  bundle: DesktopBundleContents;
};

function osLicenseCostState(
  operatingSystem: DesktopOperatingSystem,
): "included" | "outside" | "unknown" {
  if (operatingSystem.installed === "absent") return "outside";
  if (
    operatingSystem.installed === "unknown" ||
    operatingSystem.license === "unknown"
  )
    return "unknown";
  return operatingSystem.license === "licensed" ||
    operatingSystem.license === "free-open-source"
    ? "included"
    : "outside";
}

function desktopPackageCostState(
  item: Exclude<CommercialAdditionalCostKey, "shipping">,
  { assembly, operatingSystem, bundle }: DesktopCommercialContext,
): "included" | "outside" | "unknown" {
  if (item === "assembly") {
    if (assembly.status === "configured" || assembly.status === "without-os")
      return "included";
    return assembly.status === "unconfirmed" ? "unknown" : "outside";
  }
  if (item === "operating-system-license") {
    return osLicenseCostState(operatingSystem);
  }
  const peripheral = bundle[item];
  if (peripheral.status === "included") return "included";
  return peripheral.status === "excluded" ? "outside" : "unknown";
}

export function classifyCommercialCosts(
  desktopContext?: DesktopCommercialContext,
) {
  const allAdditionalCosts = commercialAdditionalCostSchema.options;
  const outsidePartsTotal = [...allAdditionalCosts];
  if (!desktopContext) {
    return {
      includedInDesktopPackage: ["hardware" as const],
      outsideDesktopTotal: ["shipping" as const],
      outsidePartsTotal,
      unknownCosts: [...allAdditionalCosts],
    };
  }
  const includedInDesktopPackage: CommercialCostItemKey[] = ["hardware"];
  const outsideDesktopTotal: CommercialAdditionalCostKey[] = [];
  const unknownCosts: CommercialAdditionalCostKey[] = [];
  for (const item of allAdditionalCosts) {
    if (item === "shipping") {
      outsideDesktopTotal.push("shipping");
      unknownCosts.push("shipping");
      continue;
    }
    const state = desktopPackageCostState(item, desktopContext);
    if (state === "included") includedInDesktopPackage.push(item);
    else if (state === "outside") outsideDesktopTotal.push(item);
    else unknownCosts.push(item);
  }
  return {
    includedInDesktopPackage,
    outsideDesktopTotal,
    outsidePartsTotal,
    unknownCosts,
  };
}

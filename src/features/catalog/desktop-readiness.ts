import { z } from "zod";
import { evaluateDesktopInclusions } from "./desktop-inclusions";
import {
  desktopBundleSlotSchema,
  validateDesktopOfferCondition,
} from "./desktop-offer-conditions";
import { catalogItemSchema, modelSchema } from "./schemas";
import type {
  DesktopBundleContents,
  DesktopBundleSlot,
  DesktopOfferCondition,
} from "./desktop-offer-conditions";
import type { ProductCatalog } from "./products";
import type { Model } from "./schemas";

const text = modelSchema.shape.id;
const positive = catalogItemSchema.shape.quantity;

export const desktopReadinessReasonSchema = z.enum([
  "condition-source-missing",
  "assembly-separate-parts",
  "assembly-unconfirmed",
  "assembly-partial",
  "mandatory-internal-installation",
  "essential-components-unverified",
  "memory-slot-conflict",
  "os-absent",
  "os-unconfirmed",
  "os-not-usable",
  "license-unconfirmed",
  "bundle-contents-unconfirmed",
]);

export const desktopReadinessResultSchema = z.strictObject({
  desktopId: text,
  revision: positive,
  readyToUse: z.boolean(),
  reasons: z.array(desktopReadinessReasonSchema),
  missingEssentialRoles: z.array(modelSchema.shape.role),
  pendingInstallations: z.array(modelSchema.shape.role),
  unknownBundleItems: z.array(desktopBundleSlotSchema),
  includedPeripherals: z.array(desktopBundleSlotSchema),
  excludedPeripherals: z.array(desktopBundleSlotSchema),
});

export type DesktopReadinessReason = z.infer<
  typeof desktopReadinessReasonSchema
>;
export type DesktopReadinessResult = z.infer<
  typeof desktopReadinessResultSchema
>;

export function classifyDesktopBundle(bundle: DesktopBundleContents) {
  const includedPeripherals: DesktopBundleSlot[] = [];
  const excludedPeripherals: DesktopBundleSlot[] = [];
  const unknownBundleItems: DesktopBundleSlot[] = [];
  for (const slot of desktopBundleSlotSchema.options) {
    const status = bundle[slot].status;
    if (status === "included") includedPeripherals.push(slot);
    else if (status === "excluded") excludedPeripherals.push(slot);
    else unknownBundleItems.push(slot);
  }
  return { includedPeripherals, excludedPeripherals, unknownBundleItems };
}

function collectAssemblyReadinessReasons(
  assembly: DesktopOfferCondition["assembly"],
): DesktopReadinessReason[] {
  if (assembly.status === "separate-parts") {
    return ["assembly-separate-parts", "mandatory-internal-installation"];
  }
  if (assembly.status === "unconfirmed") {
    return ["assembly-unconfirmed"];
  }
  if (assembly.status === "partial-assembly") {
    return ["assembly-partial", "mandatory-internal-installation"];
  }
  return [];
}

function collectOperatingSystemReadinessReasons(
  operatingSystem: DesktopOfferCondition["operatingSystem"],
): DesktopReadinessReason[] {
  const reasons: DesktopReadinessReason[] = [];
  if (operatingSystem.installed === "absent") reasons.push("os-absent");
  else if (operatingSystem.installed === "unknown")
    reasons.push("os-unconfirmed");
  else if (operatingSystem.usability !== "usable")
    reasons.push("os-not-usable");
  if (operatingSystem.license === "unknown")
    reasons.push("license-unconfirmed");
  return reasons;
}

export function desktopDeliveryReadiness(
  {
    assembly,
    operatingSystem,
    bundle,
  }: Pick<DesktopOfferCondition, "assembly" | "operatingSystem" | "bundle">,
  additionalReasons: readonly DesktopReadinessReason[] = [],
) {
  const contents = classifyDesktopBundle(bundle);
  const reasons = [
    ...collectAssemblyReadinessReasons(assembly),
    ...additionalReasons,
    ...collectOperatingSystemReadinessReasons(operatingSystem),
  ];
  if (contents.unknownBundleItems.length > 0)
    reasons.push("bundle-contents-unconfirmed");
  return { ...contents, readyToUse: reasons.length === 0, reasons };
}

export function evaluateDesktopReadiness(
  catalog: ProductCatalog,
  revisionInput: unknown,
  conditionInput: unknown,
): DesktopReadinessResult {
  const inclusions = evaluateDesktopInclusions(catalog, revisionInput);
  const revision = inclusions.parsedRevision;
  const parsedCondition = validateDesktopOfferCondition(
    catalog,
    [revision],
    conditionInput,
  );
  if (!parsedCondition.success) {
    throw parsedCondition.error;
  }
  const condition = parsedCondition.data;

  const missingSet = new Set<Model["role"]>([
    ...inclusions.composition.missing,
    ...revision.composition.gaps.map((gap) => gap.role),
  ]);
  const missingEssentialRoles = modelSchema.shape.role.options.filter((role) =>
    missingSet.has(role),
  );
  const reasons: DesktopReadinessReason[] = [];
  if (!condition.source) reasons.push("condition-source-missing");
  if (
    !inclusions.composition.complete ||
    revision.composition.gaps.length > 0
  ) {
    reasons.push("essential-components-unverified");
  }
  if (inclusions.memory.slotCheck.status === "conflict") {
    reasons.push("memory-slot-conflict");
  }
  const pendingInstallations =
    condition.assembly.status === "partial-assembly"
      ? [...condition.assembly.pendingInstallations]
      : [];

  return desktopReadinessResultSchema.parse({
    desktopId: revision.desktopId,
    revision: revision.revision,
    ...desktopDeliveryReadiness(condition, reasons),
    missingEssentialRoles,
    pendingInstallations,
  });
}

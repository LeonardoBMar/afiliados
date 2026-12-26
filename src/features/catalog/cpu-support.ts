import { z } from "zod";
import { hasUniqueValues } from "@/lib/unique-values";
import { modelSchema } from "./schemas";
import {
  motherboardSpecsSchema,
  technicalSourceSchema,
} from "./specifications";

const text = modelSchema.shape.id;
const boardIdentity = { motherboardId: text, hardwareRevision: text };
const supportRecord = z.strictObject({
  ...boardIdentity,
  cpuId: text,
  chipset: text,
  source: technicalSourceSchema,
});
export const cpuSupportSchema = z.discriminatedUnion("supported", [
  supportRecord.extend({ supported: z.literal(false) }),
  supportRecord.extend({
    supported: z.literal(true),
    minimumBios: text.optional(),
    releaseOrder: z.array(text).min(1).refine(hasUniqueValues).optional(),
  }),
]);
const selection = z
  .strictObject({
    cpu: z.object({ role: z.literal("cpu"), id: text }).nullish(),
    motherboard: z
      .object({
        role: z.literal("motherboard"),
        id: text,
        hardwareRevision: text.optional(),
        technical: motherboardSpecsSchema
          .pick({ chipset: true })
          .strip()
          .optional()
          .catch(undefined),
      })
      .nullish(),
    support: cpuSupportSchema.optional().catch(undefined),
    ownedBoard: z
      .strictObject({
        ...boardIdentity,
        version: text,
        source: z.literal("owner"),
      })
      .optional(),
  })
  .refine(
    ({ cpu, motherboard }) => !cpu || cpu.id !== motherboard?.id,
    "Identificador duplicado",
  );
type Selection = z.infer<typeof selection>;

function matchesBoard(
  board: Selection["motherboard"],
  record: z.infer<typeof supportRecord> | Selection["ownedBoard"],
) {
  return (
    !!record &&
    board?.id === record.motherboardId &&
    board.hardwareRevision === record.hardwareRevision
  );
}

function matchingSupport({ cpu, motherboard, support }: Selection) {
  const chipset = motherboard?.technical?.chipset;
  if (!support || !chipset || !("value" in chipset)) return;
  if (
    support.cpuId === cpu?.id &&
    matchesBoard(motherboard, support) &&
    support.chipset.toUpperCase() === chipset.value.toUpperCase()
  )
    return support;
}

function evaluateBios(
  support: Extract<z.infer<typeof cpuSupportSchema>, { supported: true }>,
  version?: string,
) {
  const { minimumBios, releaseOrder = [] } = support;
  if (!minimumBios)
    return {
      status: "unverified",
      reason: "minimum-undocumented",
      action: "check-cpu-support",
    } as const;
  if (!version)
    return {
      status: "attention",
      reason: "bios-unknown",
      action: "check-installed-bios",
    } as const;
  const satisfied = {
    status: "satisfied",
    reason: "bios-sufficient",
    action: "none",
  } as const;
  if (version === minimumBios) return satisfied;
  const minimum = releaseOrder.indexOf(minimumBios);
  const installed = releaseOrder.indexOf(version);
  if (minimum < 0 || installed < 0)
    return {
      status: "unverified",
      reason: "unknown-release",
      action: "check-bios-history",
    } as const;
  if (installed < minimum)
    return {
      status: "attention",
      reason: "bios-too-old",
      action: "check-bios-update",
    } as const;
  return satisfied;
}

function evidence(parsed: Selection) {
  const { cpu, motherboard, ownedBoard } = parsed;
  return {
    ruleId: "motherboard-cpu-support",
    version: 1,
    requirement: "official-cpu-support-and-bios",
    cpuId: cpu?.id,
    motherboardId: motherboard?.id,
    hardwareRevision: motherboard?.hardwareRevision,
    chipset: motherboard?.technical?.chipset,
    support: matchingSupport(parsed),
    ownedBoard: matchesBoard(motherboard, ownedBoard) ? ownedBoard : undefined,
  } as const;
}

export function checkCpuSupport(input: unknown) {
  const parsed = selection.parse(input);
  const { cpu, motherboard } = parsed;
  const check = evidence(parsed);
  const { support } = check;
  if (!cpu || !motherboard)
    return {
      ...check,
      status: "pending",
      reason: "missing-component",
      action: "select-missing-components",
    } as const;
  if (!support)
    return {
      ...check,
      status: "unverified",
      reason: "insufficient-evidence",
      action: "check-cpu-support",
    } as const;
  if (!support.supported)
    return {
      ...check,
      status: "conflict",
      reason: "unsupported-cpu",
      action: "change-cpu-or-motherboard",
    } as const;
  return { ...check, ...evaluateBios(support, check.ownedBoard?.version) };
}
export { selection as cpuSelectionSchema };

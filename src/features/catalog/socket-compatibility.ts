import { z } from "zod";
import { modelSchema } from "./schemas";
import { motherboardSpecsSchema } from "./specifications";

const part = z.object({
  id: modelSchema.shape.id,
  // A regra usa só o soquete documentado. Uma ficha incompleta mantém a peça no par.
  technical: z
    .object({ socket: motherboardSpecsSchema.shape.socket })
    .optional()
    .catch(undefined),
});
const pair = z
  .strictObject({
    cpu: part.extend({ role: z.literal("cpu") }).nullish(),
    motherboard: part.extend({ role: z.literal("motherboard") }).nullish(),
  })
  .refine(
    ({ cpu, motherboard }) => !cpu || cpu.id !== motherboard?.id,
    "Identificador duplicado",
  );

function evidence(model: z.infer<typeof part> | null | undefined) {
  if (!model) return;
  return { modelId: model.id, socket: model.technical?.socket };
}

export function checkSocketCompatibility(input: unknown) {
  const { cpu, motherboard } = pair.parse(input);
  const check = {
    ruleId: "cpu-motherboard-socket",
    version: 1,
    requirement: "same-socket",
    cpu: evidence(cpu),
    motherboard: evidence(motherboard),
  } as const;
  if (!check.cpu || !check.motherboard) {
    return {
      ...check,
      status: "pending",
      reason: "missing-component",
      action: "select-missing-components",
    } as const;
  }
  const processorSocket = check.cpu.socket;
  const boardSocket = check.motherboard.socket;
  if (
    !processorSocket ||
    !boardSocket ||
    !("value" in processorSocket) ||
    !("value" in boardSocket)
  ) {
    return {
      ...check,
      status: "unverified",
      reason: "insufficient-evidence",
      action: "check-socket-specifications",
    } as const;
  }
  if (processorSocket.value.toUpperCase() === boardSocket.value.toUpperCase()) {
    return {
      ...check,
      status: "satisfied",
      reason: "socket-match",
      action: "none",
    } as const;
  }
  return {
    ...check,
    status: "conflict",
    reason: "socket-mismatch",
    action: "change-cpu-or-motherboard",
  } as const;
}

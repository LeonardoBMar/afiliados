import { z } from "zod";
import { profileKey, profileSchema } from "@/features/catalog/schemas";

const id = z.string().trim().min(1);
const revision = z.int().positive();
const timestamp = z.iso.datetime({ offset: true });

export const editSchema = z.strictObject({
  resource: z.enum(["offer", "configuration"]),
  id,
  expectedRevision: revision,
});

export const auditEventSchema = z.strictObject({
  action: z.enum(["confirm-offer", "change-price", "publish", "withdraw"]),
  resourceId: id,
  revision,
  actorId: id,
  occurredAt: timestamp,
});

export const editResultSchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("saved"), event: auditEventSchema }),
  z.strictObject({ status: z.literal("conflict"), currentRevision: revision }),
  z.strictObject({ status: z.literal("forbidden") }),
]);

// Cada registro representa o estado de uma tentativa, inclusive após recargas.
export const attemptSchema = profileSchema
  .extend({
    id,
    result: z.enum(["recommended", "over-budget", "unavailable"]),
    exited: z.boolean(),
  })
  .refine(
    (a) => !a.exited || a.result === "recommended",
    "Saída exige uma recomendação",
  );

export function summarizeProfile(profile: unknown, records: unknown) {
  const requestedKey = profileKey(profileSchema.parse(profile));
  const attempts = z.array(attemptSchema).parse(records);
  const byId = new Map<string, z.infer<typeof attemptSchema>>();
  for (const attempt of attempts) {
    const previous = byId.get(attempt.id);
    if (
      previous &&
      (profileKey(previous) !== profileKey(attempt) ||
        previous.result !== attempt.result)
    ) {
      throw new Error("Dados divergentes para uma mesma tentativa");
    }
    if (!previous?.exited) byId.set(attempt.id, attempt);
  }
  const matching = [...byId.values()].filter(
    (attempt) => profileKey(attempt) === requestedKey,
  );
  const total = matching.length;
  const recommended = matching.filter((a) => a.result === "recommended").length;
  const exits = matching.filter((a) => a.exited).length;
  return {
    total,
    recommended,
    exits,
    overBudget: matching.filter((a) => a.result === "over-budget").length,
    unavailable: matching.filter((a) => a.result === "unavailable").length,
    coverage: total ? recommended / total : null,
    exitRate: recommended ? exits / recommended : null,
  };
}

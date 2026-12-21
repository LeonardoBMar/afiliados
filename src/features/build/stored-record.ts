import { z } from "zod";
import { buildItemSchema, buildSchema } from "./schemas";
import type { Build } from "./schemas";

function isReference(id: string) {
  return !/[\s/@?#\\]/u.test(id);
}
const localItem = buildItemSchema.refine(
  (item) =>
    isReference(item.modelId) &&
    (item.mode === "reuse" || !item.offerId || isReference(item.offerId)),
);
const localOrigin = buildSchema.shape.origin.refine(
  (origin) => !origin || isReference(origin.id),
);
export const recordSchema = buildSchema
  .required({ updatedAt: true })
  .safeExtend({
    origin: localOrigin,
    items: buildSchema.shape.items.refine((items) =>
      items.every((item) => localItem.safeParse(item).success),
    ),
  });
// Amostra de migração anterior à revisão de edição, sem formato publicado.
const previousSchema = recordSchema
  .omit({ editRevision: true })
  .extend({ formatVersion: z.literal(0) });

const fields = buildSchema.shape;
const recoverable = z.object({
  formatVersion: z.literal([0, 1]),
  editRevision: fields.editRevision.catch(0),
  items: z.array(z.unknown()).catch([]),
  origin: localOrigin.catch(undefined),
  updatedAt: fields.updatedAt.catch(undefined),
  budgetCents: fields.budgetCents.catch(undefined),
  profile: fields.profile.catch(undefined),
});
const lostChoice = z.looseObject({
  mode: z.literal("buy"),
  offerId: z.unknown(),
});
function recover(input: unknown) {
  const pending: string[] = [];
  const data = recoverable.parse(input);
  const seen = new Set<string>();
  const items = data.items.flatMap((value) => {
    let item = localItem.safeParse(value);
    if (!item.success) {
      const choice = lostChoice.safeParse(value);
      if (!choice.success) return [];
      item = localItem.safeParse({ ...choice.data, offerId: undefined });
      if (item.success && !seen.has(item.data.modelId))
        pending.push(item.data.modelId);
    }
    if (!item.success || seen.has(item.data.modelId)) return [];
    seen.add(item.data.modelId);
    return [item.data];
  });
  return {
    build: buildSchema.parse({ ...data, formatVersion: 1, items }),
    pending,
  };
}
type Restored = { build: Build; pending?: string[]; recovery?: string };
export function restoreBuild(raw: string | null): Restored {
  const build: Build = { formatVersion: 1, editRevision: 0, items: [] };
  if (raw === null) return { build };
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    value = null;
  }
  const version = z
    .object({ formatVersion: z.int().nonnegative() })
    .safeParse(value);
  if (!version.success)
    return { build, recovery: "Registro inválido. Preservamos o original." };
  if (version.data.formatVersion > 1)
    return {
      build,
      recovery: "Esta versão é mais recente. Preservamos o original.",
    };
  const current = recordSchema.safeParse(value);
  if (current.success) return { build: current.data };
  const previous = previousSchema.safeParse(value);
  if (previous.success)
    return { build: { ...previous.data, formatVersion: 1, editRevision: 0 } };
  return {
    ...recover(value),
    recovery:
      "Recuperação parcial. Ignoramos dados inválidos e preservamos o original.",
  };
}

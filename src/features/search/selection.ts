import { z } from "zod";
import { selectionKey } from "@/lib/search-storage-keys";
import { resultPage } from "./facets";
import { selectionOriginSchema } from "./result-schemas";
import type {
  CommercialFilters,
  ResultItem,
  SearchResult,
} from "./result-schemas";

const lifetime = 30 * 60_000;
const selectionMode = z.enum(["priority", "all", "only"]);
export type SelectionMode = z.infer<typeof selectionMode>;
export const selectionEntrySchema = z.strictObject({
  origin: selectionOriginSchema,
  guided: z
    .strictObject({
      key: z.string().min(1),
      token: z.uuidv4(),
      query: z
        .string()
        .regex(/^\?[^#]*$/)
        .optional(),
    })
    .optional(),
  laboratory: z.literal(true).optional(),
  revision: z.int().nonnegative().optional(),
  mode: selectionMode.optional(),
  draft: z
    .strictObject({
      target: z.string().nullable(),
      quantity: z.string().max(160),
      revision: z.int().nonnegative(),
    })
    .optional(),
  category: z.enum([
    "placa-de-video",
    "cpu",
    "memory",
    "storage",
    "motherboard",
    "case",
    "powerSupply",
    "cooling",
    "fan",
    "peripheral",
    "monitor",
    "accessory",
  ]),
  expires: z.int().positive(),
});
export type SelectionEntry = z.infer<typeof selectionEntrySchema>;
const storedEntrySchema = selectionEntrySchema.refine(validSource);

export function restoreSelection(
  filters: CommercialFilters,
  raw: string | null,
  now: number,
) {
  if (!raw) return;
  try {
    const entry = storedEntrySchema.safeParse(JSON.parse(raw)).data;
    if (!entry) return;
    const categories = filters.facets?.categoria;
    if (
      withinLifetime(entry.expires, now) &&
      entry.origin === filters.origin &&
      categories?.length === 1 &&
      categories[0] === entry.category
    )
      return entry;
  } catch {
    // Uma referência inválida equivale a uma pesquisa pública.
  }
}
export function clearFilters({
  order,
  origin,
  facets,
}: CommercialFilters): CommercialFilters {
  return origin
    ? { order, origin, facets: { categoria: facets?.categoria } }
    : { order };
}

export const positions = {
  "placa-de-video": "graphics",
  cpu: "cpu",
  memory: "memory",
  storage: "storage",
  motherboard: "motherboard",
  case: "case",
  powerSupply: "powerSupply",
  cooling: "cooling",
  fan: "fan",
  peripheral: "peripheral",
  monitor: "monitor",
  accessory: "accessory",
} as const;
export function returnId({
  origin,
  category,
}: Pick<SelectionEntry, "origin" | "category">) {
  return `${origin}-${category}`;
}
export function selectionActive(filters: CommercialFilters) {
  try {
    return restoreSelection(
      filters,
      sessionStorage.getItem(selectionKey),
      Date.now(),
    );
  } catch {
    return undefined;
  }
}

export function startSelection(
  origin: SelectionEntry["origin"],
  category: SelectionEntry["category"],
  draft?: NonNullable<SelectionEntry["draft"]>,
  source?: Pick<SelectionEntry, "guided" | "laboratory">,
) {
  sessionStorage.setItem(
    selectionKey,
    JSON.stringify({
      origin,
      category,
      draft,
      ...source,
      revision: draft?.revision,
      expires: Date.now() + lifetime,
    }),
  );
}

function validSource({ origin, guided, laboratory, draft }: SelectionEntry) {
  if (origin !== "guiado") return !guided;
  if (laboratory) return !guided;
  return Boolean(guided && draft && draft.revision === 0);
}
function withinLifetime(expires: number, now: number) {
  return expires > now && expires <= now + lifetime;
}

export function selectionPage(
  result: SearchResult,
  mode: SelectionMode,
  compatible: (item: ResultItem) => boolean,
) {
  let items = result.items;
  if (mode === "only") items = items.filter(compatible);
  if (mode === "priority")
    items = [...items].sort(
      (a, b) => Number(compatible(b)) - Number(compatible(a)),
    );
  return resultPage({ ...result, items, total: items.length });
}

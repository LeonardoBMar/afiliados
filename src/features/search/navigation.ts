import { z } from "zod";
import { centsSchema, formatBrlBudget, readBrlBudget } from "@/lib/brl-budget";
import { commercialSchema, type CommercialFilters } from "./result-schemas";

const price = z
  .string()
  .transform((v) => readBrlBudget(v))
  .pipe(centsSchema)
  .optional();
const flag = z
  .literal("1")
  .transform(() => true)
  .optional();
const routeSchema = z
  .object({
    stores: z
      .array(z.string().trim().min(1))
      .transform((ids) => (ids.length ? [...new Set(ids)] : undefined))
      .optional(),
    minPriceCents: price,
    maxPriceCents: price,
    order: z
      .enum(["menor-preco", "maior-preco"])
      .transform((v) =>
        v === "menor-preco" ? ("price-asc" as const) : ("price-desc" as const),
      )
      .optional(),
    inStock: flag,
    offersOnly: flag,
  })
  .pipe(commercialSchema);

export function readFilters(params: URLSearchParams) {
  function single(name: string) {
    const values = params.getAll(name);
    return values.length > 1 ? values : values[0];
  }
  const raw = {
    stores: params.getAll("loja"),
    minPriceCents: single("precoMin"),
    maxPriceCents: single("precoMax"),
    inStock: single("estoque"),
    offersOnly: single("ofertas"),
    order: single("ordem"),
  };
  const parsed = routeSchema.safeParse(raw);
  if (parsed.success) return parsed;
  const clean = Object.fromEntries(
    Object.entries(raw).filter(
      ([key]) => !parsed.error.issues.some((issue) => issue.path[0] === key),
    ),
  );
  clean.stores = raw.stores.filter((id) => id.trim());
  const recovered =
    routeSchema.safeParse(clean).data ??
    routeSchema.safeParse({
      ...clean,
      minPriceCents: undefined,
      maxPriceCents: undefined,
    }).data;
  return { ...parsed, recovered };
}

export function filterParams(filters: CommercialFilters = {}) {
  const params = new URLSearchParams();
  for (const id of filters.stores ?? []) params.append("loja", id);
  if (filters.minPriceCents)
    params.set("precoMin", formatBrlBudget(filters.minPriceCents));
  if (filters.maxPriceCents)
    params.set("precoMax", formatBrlBudget(filters.maxPriceCents));
  if (filters.inStock) params.set("estoque", "1");
  if (filters.offersOnly) params.set("ofertas", "1");
  if (filters.order)
    params.set(
      "ordem",
      filters.order === "price-asc" ? "menor-preco" : "maior-preco",
    );
  return params;
}
export function searchUrl(
  query: string,
  item?: string,
  revision?: number,
  filters?: CommercialFilters,
) {
  const params = filterParams(filters);
  if (query) params.set("q", query);
  if (item) params.set("item", item);
  if (revision) params.set("revisao", String(revision));
  return params.size ? "/busca?" + params.toString() : "/busca";
}
export function listUrl(query: string, filters?: CommercialFilters) {
  return searchUrl(query, undefined, undefined, filters);
}

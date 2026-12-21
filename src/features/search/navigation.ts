import { z } from "zod";
import { centsSchema, formatBrlBudget, readBrlBudget } from "@/lib/brl-budget";
import {
  facetKeys,
  type FacetKey,
  commercialSchema,
  type CommercialFilters,
} from "./result-schemas";

const price = z
  .string()
  .transform((v) => readBrlBudget(v))
  .pipe(centsSchema)
  .optional();
const flag = z
  .literal("1")
  .transform(() => true)
  .optional();
const orders = {
  "menor-preco": "price-asc",
  "maior-preco": "price-desc",
  nome: "name",
  desconto: "discount",
} as const;
const routeSchema = z
  .object({
    stores: z
      .array(z.string().trim().min(1))
      .transform((ids) => (ids.length ? [...new Set(ids)] : undefined))
      .optional(),
    minPriceCents: price,
    maxPriceCents: price,
    order: z
      .enum(["menor-preco", "maior-preco", "nome", "desconto"])
      .transform((v) => orders[v])
      .optional(),
    page: z
      .string()
      .regex(/^[1-9]\d*$/)
      .transform(Number)
      .optional(),
    facets: commercialSchema.shape.facets,
    inStock: flag,
    offersOnly: flag,
  })
  .pipe(commercialSchema);

export function readFilters(params: URLSearchParams) {
  function single(name: string) {
    const values = params.getAll(name);
    return values.length > 1 ? values : values[0];
  }
  const facets: Partial<Record<FacetKey, string[]>> = {};
  for (const key of facetKeys)
    if (params.has(key))
      facets[key] = [...new Set(params.getAll(key).map((s) => s.trim()))];
  const raw = {
    page: single("pagina"),
    facets: Object.keys(facets).length ? facets : undefined,
    stores: params.getAll("loja"),
    minPriceCents: single("precoMin") || undefined,
    maxPriceCents: single("precoMax") || undefined,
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
  appendSelections(params, filters);
  return params;
}
function appendSelections(params: URLSearchParams, filters: CommercialFilters) {
  for (const key of facetKeys)
    for (const v of filters.facets?.[key] ?? []) params.append(key, v);
  for (const [slug, order] of Object.entries(orders))
    if (filters.order === order) params.set("ordem", slug);
}
export function searchUrl(
  query: string,
  item?: string,
  revision?: number,
  filters?: CommercialFilters,
) {
  const params = filterParams(filters);
  if (filters?.page && filters.page > 1)
    params.set("pagina", String(filters.page));
  if (query) params.set("q", query);
  if (item) params.set("item", item);
  if (revision) params.set("revisao", String(revision));
  return params.size ? "/busca?" + params.toString() : "/busca";
}
export function listUrl(query: string, filters?: CommercialFilters) {
  return searchUrl(query, undefined, undefined, {
    ...filters,
    page: undefined,
  });
}
const applicability: Partial<Record<FacetKey, string[]>> = {
  chip: ["placa-de-video"],
  video: ["placa-de-video"],
  geracao: ["memory"],
  frequencia: ["memory"],
  capacidade: ["memory", "storage"],
  soquete: ["motherboard"],
  potencia: ["powerSupply"],
  formato: ["case"],
  protocolo: ["storage"],
  diametro: ["cooling"],
};
export function facetLink(
  query: string,
  filters: CommercialFilters,
  key: FacetKey,
  value: string,
) {
  const facets = { ...filters.facets };
  const selected = new Set(facets[key]);
  const active = selected.delete(value);
  if (!active) selected.add(value);
  facets[key] = [...selected];
  const removed =
    key === "categoria" &&
    selected.size &&
    removeIncompatible(facets, selected);
  return {
    href:
      listUrl(query, { ...filters, facets }) +
      (removed ? "#criterios-atualizados" : ""),
    "aria-current": active || undefined,
  };
}
function removeIncompatible(
  facets: NonNullable<CommercialFilters["facets"]>,
  selected: Set<string>,
) {
  let removed = false;
  for (const field of facetKeys) {
    const allowed = applicability[field];
    if (
      facets[field]?.length &&
      allowed &&
      !allowed.some((v) => selected.has(v))
    ) {
      delete facets[field];
      removed = true;
    }
  }
  return removed;
}

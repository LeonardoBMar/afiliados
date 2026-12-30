import {
  accessoryCategorySchema,
  peripheralCategorySchema,
} from "@/features/catalog/category-schemas";
import { formatBrlBudget } from "@/lib/brl-budget";
import { peripheralFacets, queryPlan, recognizedFacets } from "./facets";
import { listUrl } from "./navigation";
import { facetKeys } from "./result-schemas";
import type {
  CommercialFilters,
  FacetKey,
  FilterPreview,
} from "./result-schemas";

const applicability: Partial<Record<FacetKey, string[]>> = {
  ...Object.fromEntries(
    peripheralFacets.map(([key, , categories]) => [key, categories]),
  ),
  montagem: ["computador"],
  sistema: ["computador"],
  composicao: ["computador"],
  conectividade: ["computador"],
  finalidade: ["computador"],
  desempenho: ["computador"],
  vendedor: ["computador"],
  cpu: ["computador"],
  gpu: ["computador"],
  ram: ["computador"],
  armazenamento: ["computador"],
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
export function desktopFilters(filters: CommercialFilters): CommercialFilters {
  const facets = { ...filters.facets, categoria: ["computador"] };
  facets.tipo = facets.tipo?.includes("desktop") ? ["desktop"] : undefined;
  removeIncompatible(facets, new Set(facets.categoria));
  return { ...filters, facets, origin: undefined, page: undefined };
}

export function facetLink(
  query: string,
  filters: CommercialFilters,
  key: FacetKey,
  value: string,
) {
  const plan = queryPlan(query, filters);
  const recognized = recognizedFacets(plan.criteria);
  const implicit = recognized[key] === value;
  const selected = new Set(filters.facets?.[key]);
  const active = selected.delete(value) || implicit;
  if (!active) selected.add(value);
  const convert = implicit || needsCategoryCleanup(key, recognized, selected);
  const facets = { ...(convert ? plan.effective.facets : filters.facets) };
  if (convert) query = withoutAttributes(plan);
  facets[key] = [...selected];
  const removed = cleanSelection(facets, key, convert ? {} : recognized);
  return {
    href:
      listUrl(query, { ...filters, facets }) +
      (removed ? "#criterios-atualizados" : ""),
    "aria-current": active || undefined,
  };
}
function categoryKind(category: string) {
  if (category === "computador") return "desktop";
  if (category === "configuration") return "configuration";
  if (Object.hasOwn(peripheralCategorySchema.enum, category))
    return "peripheral";
  if (Object.hasOwn(accessoryCategorySchema.enum, category)) return "accessory";
  return "component";
}

function cleanSelection(
  facets: NonNullable<CommercialFilters["facets"]>,
  key: FacetKey,
  implicit: ReturnType<typeof recognizedFacets>,
) {
  const types = new Set(facets.tipo);
  if (implicit.tipo) types.add(implicit.tipo);
  if (key === "categoria") {
    const categories = chosenCategories(facets.categoria, implicit.categoria);
    const removed = removeIncompatible(facets, categories);
    if (!categories.size || !types.size) return removed;
    if ([...categories].some((category) => types.has(categoryKind(category))))
      return removed;
    delete facets.tipo;
    return true;
  }
  if (key !== "tipo") return false;
  if (!types.size) return false;
  const categories = facets.categoria ?? [];
  const kept = categories.filter((category) =>
    types.has(categoryKind(category)),
  );
  facets.categoria = kept;
  return (
    removeIncompatible(
      facets,
      chosenCategories(kept, implicit.categoria),
      types,
    ) || kept.length !== categories.length
  );
}

function removeIncompatible(
  facets: NonNullable<CommercialFilters["facets"]>,
  selected: Set<string>,
  types?: Set<string>,
) {
  let removed = false;
  for (const field of facetKeys) {
    const allowed = applicability[field];
    if (
      facets[field]?.length &&
      allowed &&
      !allowed.some((v) =>
        selected.size ? selected.has(v) : types?.has(categoryKind(v)),
      )
    ) {
      delete facets[field];
      removed = true;
    }
  }
  return removed;
}
function needsCategoryCleanup(
  key: FacetKey,
  recognized: ReturnType<typeof recognizedFacets>,
  selected: Set<string>,
) {
  if (key === "tipo" && selected.size) {
    if (recognized.categoria)
      return !selected.has(categoryKind(recognized.categoria));
    return !!recognized.geracao && !selected.has("component");
  }
  if (key !== "categoria") return false;
  if (recognized.tipo && selected.size)
    return ![...selected].some(
      (category) => categoryKind(category) === recognized.tipo,
    );
  return !recognized.categoria && !!recognized.geracao;
}
function withoutAttributes({ text, criteria }: ReturnType<typeof queryPlan>) {
  return criteria.maxPriceCents
    ? [text, "até", formatBrlBudget(criteria.maxPriceCents)].join(" ").trim()
    : text;
}
function chosenCategories(values?: string[], implicit?: string) {
  const categories = new Set(values);
  if (implicit) categories.add(implicit);
  if (categories.has("ssd") || categories.has("hdd")) categories.add("storage");
  if (
    [...categories].some((v) =>
      ["air-cooler", "liquid-cooler", "fan"].includes(v),
    )
  )
    categories.add("cooling");
  return categories;
}

export function optionLink(
  { query, filters }: FilterPreview,
  key: FacetKey,
  value: string,
) {
  const link = facetLink(query, filters, key, value);
  return {
    ...link,
    href: link.href.includes("#") ? link.href : `${link.href}#filtro-${key}`,
  };
}

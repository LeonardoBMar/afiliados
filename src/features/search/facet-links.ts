import { formatBrlBudget } from "@/lib/brl-budget";
import { queryPlan, recognizedFacets } from "./facets";
import { listUrl } from "./navigation";
import { facetKeys } from "./result-schemas";
import type {
  CommercialFilters,
  FacetKey,
  FilterPreview,
} from "./result-schemas";

const applicability: Partial<Record<FacetKey, string[]>> = {
  layout: ["keyboard"],
  switch: ["keyboard"],
  tamanho: ["keyboard"],
  "rapid-trigger": ["keyboard"],
  conexao: ["mouse", "headset", "keyboard"],
  peso: ["mouse", "headset"],
  "taxa-consulta": ["mouse"],
  microfone: ["headset"],
  bateria: ["headset"],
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
  diagonal: ["monitor"],
  resolucao: ["monitor"],
  painel: ["monitor"],
  taxa: ["monitor"],
  sincronizacao: ["monitor"],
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
  removeIncompatible(facets, new Set(facets.categoria), "computador");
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
  const convert = implicit || needsCategoryCleanup(key, recognized);
  const facets = { ...(convert ? plan.effective.facets : filters.facets) };
  if (convert) query = withoutAttributes(plan);
  const selected = new Set(facets[key]);
  const active = selected.delete(value) || implicit;
  if (!active) selected.add(value);
  facets[key] = [...selected];
  const categories = chosenCategories(
    facets.categoria,
    implicit ? undefined : recognized.categoria,
  );
  const removed =
    key === "categoria" && removeIncompatible(facets, categories, value);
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
  category: string,
) {
  if (!selected.size && category !== "computador") return false;
  let removed = false;
  for (const field of facetKeys) {
    const allowed = applicability[field];
    if (
      facets[field]?.length &&
      allowed &&
      (selected.size
        ? !allowed.some((v) => selected.has(v))
        : allowed.includes(category))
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
) {
  return key === "categoria" && !recognized.categoria && !!recognized.geracao;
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

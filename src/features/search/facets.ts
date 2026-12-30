import { compareId } from "@/features/catalog/availability";
import {
  formatTechnicalValue,
  memoryComposition,
} from "@/features/catalog/specifications";
import { facetKeys } from "./result-schemas";
import { interpretSearchQuery } from "./search-query";
import { compareRelevance } from "./text-match";
import type {
  CommercialFilters,
  FacetKey,
  ResultItem,
  SearchResult,
} from "./result-schemas";
import type { matchComponentQuery, SearchCriteria } from "./search-query";
import type { ProductCatalog } from "@/features/catalog/products";

export type SearchCandidate = ResultItem & {
  desktopFacets?: Partial<Record<FacetKey, string[]>>;
  desktopStore?: ProductCatalog["offers"][number]["storeId"];
};
type Match = ReturnType<typeof matchComponentQuery>;

export function otherAttributes(model: OtherProduct): Attributes {
  const t = model.technical;
  if (!t) return {};
  const result: Attributes =
    model.kind === "desktop"
      ? {
          cpu: t.processor?.value,
          gpu: t.graphics?.value,
          ram: t.memory?.value,
          armazenamento: t.storage?.value,
        }
      : peripheralAttributes(model.category, t);
  return Object.fromEntries(
    Object.entries(result).filter(([, value]) => value !== undefined),
  );
}
function confirmedValue(
  fact?: { value: string | number; unit?: string } | { state: string },
) {
  if (!fact) return undefined;
  if ("value" in fact) return formatTechnicalValue(fact);
  if (fact.state === "present") return "Presente";
  if (fact.state === "absent") return "Ausente";
  return undefined;
}
type OtherProduct = Extract<ProductCatalog["models"][number], { kind: string }>;
type Technical = NonNullable<OtherProduct["technical"]>;
export const peripheralFacets: [
  FacetKey,
  keyof Technical,
  OtherProduct["category"][],
][] = [
  ["layout", "layout", ["keyboard"]],
  ["switch", "switchType", ["keyboard"]],
  ["tamanho", "size", ["keyboard"]],
  ["rapid-trigger", "rapidTrigger", ["keyboard"]],
  ["tecnologia", "technology", ["keyboard"]],
  ["conexao", "connection", ["mouse", "headset", "keyboard"]],
  ["peso", "weight", ["mouse", "headset"]],
  ["taxa-consulta", "pollingRate", ["mouse", "keyboard"]],
  ["microfone", "microphone", ["headset"]],
  ["bateria", "battery", ["mouse", "headset"]],
  ["transdutores", "drivers", ["headset"]],
  ["sensor", "sensor", ["mouse"]],
  ["formato-mouse", "shape", ["mouse"]],
  ["comprimento", "length", ["mouse"]],
  ["largura", "width", ["mouse"]],
  ["altura", "height", ["mouse"]],
  ["diagonal", "diagonal", ["monitor"]],
  ["resolucao", "resolution", ["monitor"]],
  ["painel", "panel", ["monitor"]],
  ["taxa", "refreshRate", ["monitor"]],
  ["sincronizacao", "sync", ["monitor"]],
  ["conexoes", "ports", ["monitor"]],
  ["ajustes", "adjustments", ["monitor"]],
];

function peripheralAttributes(
  category: OtherProduct["category"],
  technical: Technical,
) {
  const result: Attributes = {};
  for (const [key, field, categories] of peripheralFacets)
    if (categories.includes(category))
      result[key] = confirmedValue(technical[field]);
  return result;
}

export function recognizedFacets(criteria: SearchCriteria): Attributes {
  const values: Attributes = {};
  if (criteria.category === "accessory") values.tipo = "accessory";
  else if (criteria.category)
    values.categoria = categorySlug(criteria.category);
  if (criteria.memoryGeneration) values.geracao = criteria.memoryGeneration;
  if (criteria.memoryCapacityGb)
    values.capacidade = `${criteria.memoryCapacityGb} GB`;
  return values;
}
export function queryPlan(query: string, filters: CommercialFilters = {}) {
  const { remainingQuery, criteria } = interpretSearchQuery(query);

  const facets = { ...filters.facets };
  for (const [key, value] of Object.entries(recognizedFacets(criteria)) as [
    FacetKey,
    string,
  ][])
    facets[key] = [...new Set([...(facets[key] ?? []), value])];
  if (filters.origin) facets.categoria = filters.facets?.categoria;
  return { text: remainingQuery, criteria, effective: { ...filters, facets } };
}
type Component = Extract<ProductCatalog["models"][number], { role: string }>;
type Attributes = Partial<Record<FacetKey, string>>;

export function attributes(model: Component): Attributes {
  const spec: Attributes = {};
  switch (model.role) {
    default:
      addProductSpecs(model, spec);
      break;
    case "motherboard":
      spec.soquete = formatTechnicalValue(model.technical?.socket);
      break;
    case "powerSupply":
      spec.potencia = formatTechnicalValue(model.technical?.power);
      break;
    case "cooling":
      spec.diametro = formatTechnicalValue(model.technical?.fanDiameter);
      break;
    case "case":
      spec.formato = formatTechnicalValue(model.technical?.boardFormat);
      break;
  }
  return Object.fromEntries(
    Object.entries(spec).filter(([, value]) => value !== undefined),
  );
}

export function categorySlug(category: string) {
  return category === "graphics" ? "placa-de-video" : category;
}
function values(item: ResultItem): Attributes {
  return {
    ...item.attributes,
    tipo: item.kind,
    marca: item.brand,
    categoria: categorySlug(item.category ?? item.kind),
  };
}
export function matchesBenefits(
  benefits: ResultItem["benefits"],
  filters: CommercialFilters,
) {
  const selected = filters.facets?.beneficio;
  return (
    !selected?.length || !!benefits?.some((value) => selected.includes(value))
  );
}
export function matchesFacets(
  item: SearchCandidate,
  filters: CommercialFilters,
  except?: FacetKey,
) {
  const row = values(item);
  return facetKeys.every((key) => {
    const group = filters.facets?.[key];
    if (key === except || !group?.length) return true;
    if (key === "beneficio") return matchesBenefits(item.benefits, filters);
    if (key === "categoria")
      return matchesCategory(item, group, filters.origin);
    const options = item.desktopFacets?.[key];
    return options
      ? options.some((value) => group.includes(value))
      : group.includes(row[key] ?? "");
  });
}
function facetOptions(item: SearchCandidate, key: FacetKey) {
  if (key === "beneficio") return item.benefits ?? [];
  const options = item.desktopFacets?.[key];
  if (options) return options;
  const value = values(item)[key];
  if (!value) return [];
  return key === "categoria" && item.subcategory
    ? [value, item.subcategory]
    : [value];
}

export function countsFor(
  items: SearchCandidate[],
  filters: CommercialFilters,
) {
  const { tipo, categoria } = filters.facets ?? {};
  const matchingCategories = items.filter(
    (item) =>
      (!tipo?.length || tipo.includes(item.kind)) &&
      (!categoria?.length || matchesCategory(item, categoria, filters.origin)),
  );
  return Object.fromEntries(
    facetKeys.map((key) => {
      const options = initialCounts(filters, key);
      const counted = new Set<string>();
      const candidates = isSpecificationFacet(key) ? matchingCategories : items;
      for (const item of candidates) {
        const choices = facetOptions(item, key);
        if (!choices.length) continue;
        const matches = matchesFacets(item, filters, key);
        for (const value of choices) {
          if (!matches && key === "beneficio") continue;
          const id = JSON.stringify([item.kind, item.id, value]);
          if (counted.has(id)) continue;
          options.set(value, (options.get(value) ?? 0) + Number(matches));
          if (matches) counted.add(id);
        }
      }
      return [key, Object.fromEntries(options)];
    }),
  );
}

export function discount(item: ResultItem) {
  return item.referenceCents && item.pixCents
    ? (item.referenceCents - item.pixCents) / item.referenceCents
    : 0;
}
export function isSpecificationFacet(key: FacetKey) {
  return !["tipo", "categoria", "marca", "beneficio"].includes(key);
}
export const pageSize = 24;
export function resultPage(result: SearchResult): SearchResult {
  const { filters, total, items } = result;
  const page = Math.min(
    filters.page ?? 1,
    Math.max(1, Math.ceil(total / pageSize)),
  );
  return {
    ...result,
    filters: filters.page ? { ...filters, page } : filters,
    items: items.slice((page - 1) * pageSize, page * pageSize),
  };
}
function addProductSpecs(model: Component, spec: Attributes) {
  switch (model.role) {
    case "graphics": {
      const { chipManufacturer, videoMemory } = model.technical ?? {};
      spec.chip = formatTechnicalValue(chipManufacturer);
      spec.video = formatTechnicalValue(videoMemory);
      break;
    }
    case "memory": {
      const { generation, transferRate } = model.technical ?? {};
      spec.geracao = formatTechnicalValue(generation);
      spec.frequencia = formatTechnicalValue(transferRate);
      const { capacityGb } = memoryComposition(model, 1);
      if (capacityGb) spec.capacidade = `${capacityGb} GB`;
      break;
    }
    case "storage":
      spec.protocolo = formatTechnicalValue(model.technical?.protocol);
      if (model.capacityGb && model.capacitySource)
        spec.capacidade = `${model.capacityGb} GB`;
      break;
  }
}
export function meetsPrice(
  pix: number | undefined,
  filters: CommercialFilters,
  limit?: number,
) {
  const { minPriceCents, maxPriceCents, inStock, offersOnly } = filters;
  if (pix === undefined)
    return !(minPriceCents || maxPriceCents || limit || inStock || offersOnly);
  return (
    pix >= (minPriceCents ?? 0) &&
    pix <= Math.min(maxPriceCents ?? Infinity, limit ?? Infinity)
  );
}
function ordered(
  items: ResultItem[],
  { order }: CommercialFilters,
  match: Match,
) {
  function rank(item: ResultItem) {
    return item.kind === "component" ? match.relevance.get(item.id) : undefined;
  }
  if (order === "name")
    return items.sort(
      (a, b) => a.name.localeCompare(b.name, "pt-BR") || compareId(a.id, b.id),
    );
  return items.sort((a, b) => {
    if (order === "discount")
      return discount(b) - discount(a) || compareId(a.id, b.id);
    if (!order) {
      const difference = compareRelevance(rank(a), rank(b));
      if (difference) return difference;
    }
    if (a.pixCents === undefined || b.pixCents === undefined)
      return (
        Number(a.pixCents === undefined) - Number(b.pixCents === undefined)
      );
    if (!order) return 0;
    return order === "price-asc"
      ? a.pixCents - b.pixCents
      : b.pixCents - a.pixCents;
  });
}
export function facetResults(
  items: ResultItem[],
  filters: CommercialFilters,
  match: Match,
) {
  function within(item: ResultItem, options: CommercialFilters) {
    return meetsPrice(item.pixCents, options, match.criteria.maxPriceCents);
  }
  const priced = items.filter((i) => within(i, filters));
  const filtered = distinctProducts(
    priced.filter((i) => matchesFacets(i, filters)),
  );
  const hasDiscount = filtered.some((item) => discount(item) > 0);
  const order =
    filters.order === "discount" && !hasDiscount ? undefined : filters.order;
  return {
    order,
    counts: countsFor(priced, filters),
    total: filtered.length,
    stockCount: filtered.filter((i) => i.pixCents !== undefined).length,
    hasDiscount,
    items: ordered(filtered, { order }, match),
  };
}

// A seleção comercial já ordenou as ofertas de cada revisão por PIX.
function distinctProducts(candidates: SearchCandidate[]) {
  const groups = Map.groupBy(candidates, (item) =>
    item.kind === "desktop" ? item.id : item,
  );
  const items: ResultItem[] = [];
  for (const group of groups.values()) {
    const [first] = group;
    if (!first) continue;
    if (first.kind !== "desktop") {
      items.push(first);
      continue;
    }
    const item = { ...first };
    delete item.desktopStore;
    delete item.desktopFacets;
    if (item.desktopComparison) {
      item.desktopComparison = {
        ...item.desktopComparison,
        offers: group.flatMap((row) => row.desktopComparison?.offers ?? []),
      };
    }
    if (first.desktopStore)
      item.otherStoreCount =
        new Set(group.map((row) => row.desktopStore)).size - 1;
    items.push(item);
  }
  return items;
}
function initialCounts(filters: CommercialFilters, key: FacetKey) {
  const counts = new Map<string, number>();
  for (const value of filters.facets?.[key] ?? []) counts.set(value, 0);
  return counts;
}
function selectionCategory(item: ResultItem) {
  if (item.kind === "peripheral")
    return item.category === "monitor" ? "monitor" : "peripheral";
  if (item.kind === "accessory") return "accessory";
  if (item.subcategory === "fan") return "fan";
  return categorySlug(item.category ?? item.kind);
}
function matchesCategory(
  item: ResultItem,
  group: string[],
  origin: CommercialFilters["origin"],
) {
  if (origin === "bancada") return group.includes(selectionCategory(item));
  return (
    (!!item.subcategory && group.includes(item.subcategory)) ||
    group.includes(categorySlug(item.category ?? item.kind))
  );
}

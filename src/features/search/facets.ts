import { compareId } from "../catalog/availability";
import { compareRelevance } from "./text-match";
import type { matchComponentQuery } from "./search-query";
type Match = ReturnType<typeof matchComponentQuery>;
import { memoryComposition } from "../catalog/specifications";
import type { ProductCatalog } from "../catalog/products";
import {
  facetKeys,
  type FacetKey,
  type CommercialFilters,
  type ResultItem,
} from "./result-schemas";
type Component = Extract<ProductCatalog["models"][number], { role: string }>;
type Attributes = Partial<Record<FacetKey, string>>;

function fact(
  value?: { value: string | number; unit?: string } | { state: string },
) {
  if (value && "value" in value)
    return [value.value, value.unit].filter(Boolean).join(" ");
}
export function attributes(model: Component): Attributes {
  const spec: Attributes = {};
  switch (model.role) {
    default:
      addProductSpecs(model, spec);
      break;
    case "motherboard":
      spec.soquete = fact(model.technical?.socket);
      break;
    case "powerSupply":
      spec.potencia = fact(model.technical?.power);
      break;
    case "cooling":
      spec.diametro = fact(model.technical?.fanDiameter);
      break;
    case "case":
      spec.formato = fact(model.technical?.boardFormat);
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
export function matchesFacets(
  item: ResultItem,
  filters: CommercialFilters,
  except?: FacetKey,
) {
  const row = values(item);
  return facetKeys.every((key) => {
    const group = filters.facets?.[key];
    return key === except || !group?.length || group.includes(row[key] ?? "");
  });
}
export function countsFor(items: ResultItem[], filters: CommercialFilters) {
  return Object.fromEntries(
    facetKeys.map((key) => {
      const options = new Map<string, number>();
      for (const value of filters.facets?.[key] ?? []) options.set(value, 0);
      for (const item of items) {
        const value = values(item)[key];
        if (!value) continue;
        const count = Number(matchesFacets(item, filters, key));
        options.set(value, (options.get(value) ?? 0) + count);
      }
      return [key, Object.fromEntries(options)];
    }),
  );
}

export function discount(item: ResultItem) {
  return item.referenceCents && item.pixCents
    ? 1 - item.pixCents / item.referenceCents
    : 0;
}
export const pageSize = 24;
function addProductSpecs(model: Component, spec: Attributes) {
  switch (model.role) {
    case "graphics": {
      const { chipManufacturer, videoMemory } = model.technical ?? {};
      spec.chip = fact(chipManufacturer);
      spec.video = fact(videoMemory);
      break;
    }
    case "memory": {
      const { generation, transferRate } = model.technical ?? {};
      spec.geracao = fact(generation);
      spec.frequencia = fact(transferRate);
      const { capacityGb } = memoryComposition(model, 1);
      if (capacityGb) spec.capacidade = capacityGb + " GB";
      break;
    }
    case "storage":
      spec.protocolo = fact(model.technical?.protocol);
      if (model.capacityGb && model.capacitySource)
        spec.capacidade = model.capacityGb + " GB";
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
  const within = (item: ResultItem, options: CommercialFilters) =>
    meetsPrice(item.pixCents, options, match.criteria.maxPriceCents);
  const priced = items.filter((i) => within(i, filters));
  const filtered = priced.filter((i) => matchesFacets(i, filters));
  return {
    counts: countsFor(priced, filters),
    total: filtered.length,
    stockCount: filtered.filter((i) => i.pixCents !== undefined).length,
    hasDiscount: filtered.some((item) => discount(item) > 0),
    items: ordered(filtered, filters, match),
  };
}

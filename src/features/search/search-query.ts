import { z } from "zod";
import { memorySpecsSchema } from "@/features/catalog/specifications";
import { centsSchema } from "@/lib/brl-budget";
import { extractCategoryRequirements, memoryCapacities } from "./model-index";
import { parseSearchText, stripDiacriticsAndCase } from "./normalize";
import {
  extractPriceCeiling,
  removePriceCeilingCriterion,
  sliceWithoutSpan,
} from "./query-criteria";
import {
  searchableCatalogModelsSchema,
  searchableCatalogRoleSchema,
  searchableCatalogSubcategorySchema,
} from "./schemas";
import { rankCatalogModels } from "./text-match";
import type { SearchableCatalogModel } from "./schemas";

export const searchCriteriaSchema = z.strictObject({
  category: z
    .union([
      searchableCatalogRoleSchema,
      searchableCatalogSubcategorySchema,
      z.enum(["mouse", "keyboard", "computador", "accessory", "configuration"]),
    ])
    .optional(),
  memoryGeneration: z
    .string()
    .regex(/^DDR[3-7]$/)
    .optional(),
  memoryCapacityGb: z.int().positive().optional(),
  maxPriceCents: centsSchema.optional(),
});
export type SearchCriteria = z.infer<typeof searchCriteriaSchema>;
type Attribute = Exclude<keyof SearchCriteria, "maxPriceCents">;

function singleMatch(query: string, pattern: RegExp) {
  const matches = [...query.matchAll(pattern)];
  return matches.length === 1 ? matches[0] : undefined;
}

const productCategories: ReadonlyMap<string, SearchCriteria["category"]> =
  new Map([
    ["mouse", "mouse"],
    ["teclado", "keyboard"],
    ["pc montado", "computador"],
    ["acessorios", "accessory"],
    ["configuracoes", "configuration"],
  ]);

function findCategories(query: string) {
  const candidates = [];
  for (const span of query.matchAll(
    /(?<!\S)(?:pc\s+montado\b|mem[oó]ria\s+ram\b|\S+)/gi,
  )) {
    const word = stripDiacriticsAndCase(span[0])
      .replace(/\s+/g, " ")
      .replace(/^memoria\s+ram$/, "ram");
    const [requirement] = extractCategoryRequirements([word]);
    const category: SearchCriteria["category"] =
      productCategories.get(word) ??
      requirement?.subcategory ??
      requirement?.role;
    if (category) candidates.push({ category, span });
  }
  return candidates;
}

function normalizeGeneration(value: string) {
  return value
    .trim()
    .replace(/^ddr\s+/i, "DDR")
    .toUpperCase();
}

function hasAmbiguousBounds(withoutPrice: string) {
  const folded = stripDiacriticsAndCase(withoutPrice);
  // Limites técnicos, alternativas e quantidades por módulo não são totais exatos.
  return (
    /\b(?:ate|maximo|minimo|acima|abaixo|entre|ou|por modulo|cada|mais de|menos de)\b|\d\s*[x×]\s*\d/.test(
      folded,
    ) || [...folded.matchAll(/\bddr\s*\d+\b/g)].length > 1
  );
}

function attributes(query: string, withoutPrice: string) {
  const criteria: SearchCriteria = {};
  const spans: Partial<Record<Attribute, RegExpExecArray>> = {};
  if (hasAmbiguousBounds(withoutPrice)) return { criteria, spans };
  const categories = findCategories(query);
  if (categories.length > 1) return { criteria, spans };
  const [category] = categories;
  if (category) {
    criteria.category = category.category;
    spans.category = category.span;
  }
  return withMemoryAttributes(query, criteria, spans);
}

function withMemoryAttributes(
  query: string,
  criteria: SearchCriteria,
  spans: Partial<Record<Attribute, RegExpExecArray>>,
) {
  const generation = singleMatch(query, /(?<!\S)ddr\s*[3-7](?!\S)/gi);
  const capacity = singleMatch(query, /(?<!\S)(?:de\s+)?\d+\s*gb(?!\S)/gi);
  // Ao remover “RAM”, a dupla geração + capacidade continua exigindo evidência.
  if (
    criteria.category === "memory" ||
    (!criteria.category && generation && capacity)
  ) {
    if (generation) {
      criteria.memoryGeneration = normalizeGeneration(generation[0]);
      spans.memoryGeneration = generation;
    }
    if (capacity) {
      const [gb] = parseSearchText(capacity[0]).capacitiesGb;
      if (gb) {
        criteria.memoryCapacityGb = gb;
        spans.memoryCapacityGb = capacity;
      }
    }
  }
  return { criteria, spans };
}

function readCriteria(rawQuery: unknown) {
  const { originalQuery, priceCeiling, remainingQuery } =
    extractPriceCeiling(rawQuery);
  // Os trechos são sempre localizados no original para não unir termos separados pelo teto.
  const { criteria, spans } = attributes(originalQuery, remainingQuery);
  if (priceCeiling) criteria.maxPriceCents = priceCeiling.maxPriceCents;
  return { originalQuery, priceCeiling, criteria, spans };
}

export function interpretSearchQuery(rawQuery: unknown) {
  const { originalQuery, priceCeiling, criteria, spans } =
    readCriteria(rawQuery);
  const ranges = Object.values(spans).map((span) => ({
    start: span.index,
    end: span.index + span[0].length,
  }));
  if (priceCeiling) ranges.push(priceCeiling);
  // Remover da direita para a esquerda mantém os índices dos trechos anteriores.
  const remainingQuery = ranges
    .sort((a, b) => b.start - a.start)
    .reduce(
      (rest, { start, end }) => rest.slice(0, start) + rest.slice(end),
      originalQuery,
    )
    .trim()
    .replace(/\s+/g, " ");
  const emptyTextMode = Object.keys(criteria).length ? "filters" : "browse";
  const mode = remainingQuery ? "text" : emptyTextMode;
  return {
    originalQuery,
    remainingQuery,
    mode,
    criteria: searchCriteriaSchema.parse(criteria),
  } as const;
}

export function removeSearchCriterion(
  rawQuery: unknown,
  key: keyof SearchCriteria,
) {
  const { originalQuery, priceCeiling, spans } = readCriteria(rawQuery);
  if (key === "maxPriceCents") {
    return priceCeiling
      ? removePriceCeilingCriterion(originalQuery, priceCeiling)
      : originalQuery;
  }
  const span = spans[key];
  return span
    ? sliceWithoutSpan(originalQuery, span.index, span.index + span[0].length)
    : originalQuery;
}

function matchesGeneration(model: SearchableCatalogModel, expected: string) {
  const { generation } = memorySpecsSchema.parse(model.technical ?? {});
  return (
    !!generation &&
    "value" in generation &&
    normalizeGeneration(generation.value) === expected
  );
}

function matchesCriteria(
  model: SearchableCatalogModel,
  criteria: SearchCriteria,
) {
  if (model.status !== "published") return false;
  if (
    criteria.category &&
    criteria.category !== model.role &&
    criteria.category !== model.subcategory
  )
    return false;
  if (model.role !== "memory")
    return !criteria.memoryGeneration && !criteria.memoryCapacityGb;
  return matchesMemory(model, criteria);
}

function matchesMemory(
  model: SearchableCatalogModel,
  criteria: SearchCriteria,
) {
  if (
    criteria.memoryGeneration &&
    !matchesGeneration(model, criteria.memoryGeneration)
  )
    return false;
  return (
    !criteria.memoryCapacityGb ||
    memoryCapacities(model).has(criteria.memoryCapacityGb)
  );
}

// O teto segue para a seleção de ofertas. Aqui só se avalia a identidade dos componentes.
export function matchComponentQuery(rawQuery: unknown, rawModels: unknown) {
  const query = interpretSearchQuery(rawQuery);
  const models = searchableCatalogModelsSchema
    .parse(rawModels)
    .filter((model) => matchesCriteria(model, query.criteria));
  const matches =
    query.mode === "text"
      ? rankCatalogModels(query.remainingQuery, models).scored
      : undefined;
  const modelIds =
    matches?.map(({ item }) => item.modelId) ??
    models.map((model) => model.id).sort();
  const relevance = new Map(matches?.map((m) => [m.item.modelId, m.metrics]));
  return { ...query, modelIds, relevance };
}

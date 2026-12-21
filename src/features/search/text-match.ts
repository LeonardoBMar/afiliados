import { compareId } from "@/features/catalog/availability";
import {
  buildQueryContext,
  hasDivergentLineRole,
  hasSuffixAfterNumericCode,
  hasUnrequestedVariantSuffix,
  matchesOnlyCompatibilityClause,
  satisfiesCategoryConstraints,
  satisfiesVariantIdentity,
} from "./identity-rules";
import { indexCatalogModel } from "./model-index";
import { parseSearchText } from "./normalize";
import { searchableCatalogModelsSchema, searchQuerySchema } from "./schemas";
import type { QueryContext } from "./identity-rules";
import type { IndexedCatalogModel } from "./model-index";
import type { ParsedText } from "./normalize";
import type {
  SearchableCatalogModel,
  TextMatchItem,
  TextMatchKind,
  TextMatchResult,
} from "./schemas";

const kindPriority: Record<TextMatchKind, number> = {
  exact: 0,
  variant: 1,
  terms: 2,
  category: 3,
};

type CandidateScore = {
  item: TextMatchItem;
  normalizedName: string;
  hasVariantSuffix: boolean;
  exactFullName: boolean;
  fromCanonicalName: boolean;
  contiguousMatch: boolean;
  nameMatchedTokens: number;
  extraNameTokens: number;
  extraCapacities: number;
  firstMatchIndex: number;
};

type TitleEvaluation = {
  matchKind: "exact" | "variant";
  exactFullName: boolean;
  contiguousMatch: boolean;
  matchedTokens: number;
  extraNameTokens: number;
  firstMatchIndex: number;
};

function findContiguousIndex(
  haystack: readonly string[],
  needle: readonly string[],
): number {
  if (needle.length === 0 || needle.length > haystack.length) return -1;
  for (let start = 0; start <= haystack.length - needle.length; start += 1) {
    const matches = needle.every(
      (token, offset) => haystack[start + offset] === token,
    );
    if (matches) return start;
  }
  return -1;
}

function partitionIdentityTokens(
  titleSet: ReadonlySet<string>,
  identityAttributes: ReadonlySet<string>,
  queryTokens: readonly string[],
): string[] | undefined {
  const titleQueryTokens: string[] = [];
  for (const token of queryTokens) {
    if (titleSet.has(token)) {
      titleQueryTokens.push(token);
    } else if (!identityAttributes.has(token)) {
      return undefined;
    }
  }
  if (queryTokens.length > 0 && titleQueryTokens.length === 0) {
    return undefined;
  }
  return titleQueryTokens;
}

function evaluateTitle(
  parsedTitle: ParsedText,
  query: ParsedText,
  identityAttributes: ReadonlySet<string>,
  extraCapacities: number,
): TitleEvaluation | undefined {
  const titleSet = new Set(parsedTitle.tokens);
  const titleQueryTokens = partitionIdentityTokens(
    titleSet,
    identityAttributes,
    query.tokens,
  );
  if (!titleQueryTokens) return undefined;

  const contiguousIndex = findContiguousIndex(
    parsedTitle.tokens,
    titleQueryTokens,
  );
  const variantSuffix = hasUnrequestedVariantSuffix(
    parsedTitle.tokens,
    titleQueryTokens,
    contiguousIndex,
  );
  const matchIndex =
    contiguousIndex < 0 ? Number.MAX_SAFE_INTEGER : contiguousIndex;
  const matchKind = variantSuffix ? "variant" : "exact";
  const allInTitle = titleQueryTokens.length === query.tokens.length;
  return {
    matchKind,
    exactFullName:
      allInTitle &&
      !variantSuffix &&
      parsedTitle.tokens.length === titleQueryTokens.length &&
      extraCapacities === 0,
    contiguousMatch: titleQueryTokens.length === 0 || contiguousIndex >= 0,
    matchedTokens: titleQueryTokens.length,
    extraNameTokens: Math.max(
      0,
      parsedTitle.tokens.length - titleQueryTokens.length,
    ),
    firstMatchIndex: titleQueryTokens.length === 0 ? 0 : matchIndex,
  };
}

function buildItem(
  model: SearchableCatalogModel,
  matchKind: TextMatchKind,
): TextMatchItem {
  return {
    modelId: model.id,
    familyId: model.familyId,
    name: model.name,
    role: model.role,
    matchKind,
  };
}

function matchCombinedTokens(
  indexed: IndexedCatalogModel,
  tokens: readonly string[],
): { nameMatched: number; outsideCategory: number } | undefined {
  const nameTokens = new Set(indexed.parsedName.tokens);
  const secondaryTokens = new Set([
    ...indexed.attributeTokens,
    ...indexed.parsedAlternatives.flatMap((alt) => alt.tokens),
  ]);
  let nameMatched = 0;
  let outsideCategory = 0;

  for (const token of tokens) {
    const inName = nameTokens.has(token);
    const inSecondary = secondaryTokens.has(token);
    if (!inName && !inSecondary && !indexed.categoryTokens.has(token)) {
      return undefined;
    }
    if (inName) nameMatched += 1;
    if (inName || inSecondary) outsideCategory += 1;
  }

  return { nameMatched, outsideCategory };
}

function evaluateCombinedFields(
  indexed: IndexedCatalogModel,
  query: ParsedText,
  extraCapacities: number,
): CandidateScore | undefined {
  const counts = matchCombinedTokens(indexed, query.tokens);
  if (!counts) return undefined;

  const matchKind: TextMatchKind =
    counts.outsideCategory === 0 && query.tokens.length > 0
      ? "category"
      : "terms";
  const hasVariantSuffix = hasSuffixAfterNumericCode(
    indexed.primaryName.tokens,
    new Set(query.tokens),
  );

  return {
    item: buildItem(indexed.model, matchKind),
    normalizedName: indexed.parsedName.normalized,
    hasVariantSuffix,
    exactFullName: false,
    fromCanonicalName: counts.nameMatched > 0,
    contiguousMatch: false,
    nameMatchedTokens: counts.nameMatched,
    extraNameTokens: Math.max(
      0,
      indexed.parsedName.tokens.length - counts.nameMatched,
    ),
    extraCapacities,
    firstMatchIndex: Number.MAX_SAFE_INTEGER,
  };
}

function scoreFromTitle(
  indexed: IndexedCatalogModel,
  evaluation: TitleEvaluation,
  fromCanonicalName: boolean,
  extraCapacities: number,
): CandidateScore {
  return {
    item: buildItem(indexed.model, evaluation.matchKind),
    normalizedName: indexed.parsedName.normalized,
    hasVariantSuffix: evaluation.matchKind === "variant",
    exactFullName: fromCanonicalName && evaluation.exactFullName,
    fromCanonicalName,
    contiguousMatch: evaluation.contiguousMatch,
    nameMatchedTokens: fromCanonicalName ? evaluation.matchedTokens : 0,
    extraNameTokens: evaluation.extraNameTokens,
    extraCapacities,
    firstMatchIndex: evaluation.firstMatchIndex,
  };
}

function bestAlternativeScore(
  indexed: IndexedCatalogModel,
  query: ParsedText,
  extraCapacities: number,
): CandidateScore | undefined {
  let best: CandidateScore | undefined;
  for (const alternative of indexed.parsedAlternatives) {
    const altMatch = evaluateTitle(
      alternative,
      query,
      indexed.identityAttributeTokens,
      extraCapacities,
    );
    if (!altMatch) continue;
    const candidate = scoreFromTitle(indexed, altMatch, false, extraCapacities);
    if (!best || compareCandidates(candidate, best) < 0) {
      best = candidate;
    }
  }
  return best;
}

function scoreModel(
  model: SearchableCatalogModel,
  context: QueryContext,
): CandidateScore | undefined {
  if (model.status !== "published") return undefined;
  if (!satisfiesCategoryConstraints(model, context.categoryRequirements)) {
    return undefined;
  }

  const indexed = indexCatalogModel(model);
  const query = context.parsed;
  if (!query.capacitiesGb.every((gb) => indexed.capacitiesGb.has(gb))) {
    return undefined;
  }
  if (!satisfiesVariantIdentity(indexed, context.requiredVariantPairs)) {
    return undefined;
  }

  const extraCapacities = [...indexed.capacitiesGb].filter(
    (gb) => !query.capacitiesGb.includes(gb),
  ).length;
  const allowDirectIdentity =
    !hasDivergentLineRole(model, context) &&
    !matchesOnlyCompatibilityClause(indexed, query.tokens);

  if (allowDirectIdentity) {
    const canonical = evaluateTitle(
      query.normalized === indexed.parsedName.normalized
        ? indexed.parsedName
        : indexed.primaryName,
      query,
      indexed.identityAttributeTokens,
      extraCapacities,
    );
    if (canonical) {
      return scoreFromTitle(indexed, canonical, true, extraCapacities);
    }
    const alternative = bestAlternativeScore(indexed, query, extraCapacities);
    if (alternative) return alternative;
  }

  return evaluateCombinedFields(indexed, query, extraCapacities);
}

function rankMetrics(candidate: CandidateScore): readonly number[] {
  return [
    kindPriority[candidate.item.matchKind],
    Number(candidate.hasVariantSuffix),
    Number(!candidate.exactFullName),
    Number(!candidate.fromCanonicalName),
    Number(!candidate.contiguousMatch),
    -candidate.nameMatchedTokens,
    candidate.extraNameTokens,
    candidate.extraCapacities,
    candidate.firstMatchIndex,
  ];
}

export function compareRelevance(
  left: readonly number[] = [kindPriority.terms],
  right: readonly number[] = [kindPriority.terms],
) {
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const diff = (left[index] ?? 0) - (right[index] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}
function compareCandidates(a: CandidateScore, b: CandidateScore) {
  return (
    compareRelevance(rankMetrics(a), rankMetrics(b)) ||
    compareId(a.normalizedName, b.normalizedName) ||
    compareId(a.item.modelId, b.item.modelId)
  );
}

export function matchCatalogModels(
  rawQuery: unknown,
  rawModels: unknown,
): TextMatchResult {
  const { query, normalizedQuery, scored } = rankCatalogModels(
    rawQuery,
    rawModels,
  );
  return { query, normalizedQuery, matches: scored.map((entry) => entry.item) };
}
export function rankCatalogModels(rawQuery: unknown, rawModels: unknown) {
  const query = searchQuerySchema.parse(rawQuery);
  const models = searchableCatalogModelsSchema.parse(rawModels);
  const parsedQuery = parseSearchText(query);

  if (
    parsedQuery.hasInvalidCapacity ||
    (parsedQuery.tokens.length === 0 && parsedQuery.capacitiesGb.length === 0)
  ) {
    return {
      query,
      normalizedQuery: parsedQuery.normalized,
      scored: [],
    };
  }

  const context = buildQueryContext(parsedQuery);
  const scored: CandidateScore[] = [];
  for (const model of models) {
    const candidate = scoreModel(model, context);
    if (candidate) scored.push(candidate);
  }
  scored.sort(compareCandidates);

  return {
    query,
    normalizedQuery: parsedQuery.normalized,
    scored: scored.map((entry) => ({
      item: entry.item,
      metrics: rankMetrics(entry),
    })),
  };
}

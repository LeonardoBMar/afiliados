import { indexCatalogModel, type IndexedCatalogModel } from "./model-index";
import { parseSearchText, type ParsedText } from "./normalize";
import {
  searchQuerySchema,
  searchableCatalogModelsSchema,
  type SearchableCatalogModel,
  type TextMatchItem,
  type TextMatchKind,
  type TextMatchResult,
} from "./schemas";

const MODEL_VARIANT_SUFFIXES = new Set([
  "ti",
  "super",
  "xt",
  "xtx",
  "gre",
  "oc",
  "se",
  "le",
  "pro",
  "plus",
  "ultra",
  "max",
  "x",
  "x3d",
  "g",
  "gt",
  "ge",
  "f",
  "k",
  "kf",
  "ks",
]);

const KIND_PRIORITY: Record<TextMatchKind, number> = {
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

function compareCodePoint(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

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

function hasSuffixAfterNumericCode(
  nameTokens: readonly string[],
  querySet: ReadonlySet<string>,
): boolean {
  for (let index = 0; index < nameTokens.length - 1; index += 1) {
    const current = nameTokens[index];
    const next = nameTokens[index + 1];
    if (
      current &&
      next &&
      /^\d{3,5}$/.test(current) &&
      querySet.has(current) &&
      MODEL_VARIANT_SUFFIXES.has(next) &&
      !querySet.has(next)
    ) {
      return true;
    }
  }
  return false;
}

function hasUnrequestedVariantSuffix(
  nameTokens: readonly string[],
  queryTokens: readonly string[],
  contiguousIndex: number,
): boolean {
  const querySet = new Set(queryTokens);
  if (contiguousIndex >= 0) {
    const afterContiguous = nameTokens[contiguousIndex + queryTokens.length];
    if (
      afterContiguous &&
      MODEL_VARIANT_SUFFIXES.has(afterContiguous) &&
      !querySet.has(afterContiguous)
    ) {
      return true;
    }
  }
  return hasSuffixAfterNumericCode(nameTokens, querySet);
}

function evaluateTitle(
  parsedTitle: ParsedText,
  query: ParsedText,
  extraCapacities: number,
): TitleEvaluation | undefined {
  const titleSet = new Set(parsedTitle.tokens);
  if (!query.tokens.every((token) => titleSet.has(token))) return undefined;

  const contiguousIndex = findContiguousIndex(parsedTitle.tokens, query.tokens);
  const variantSuffix = hasUnrequestedVariantSuffix(
    parsedTitle.tokens,
    query.tokens,
    contiguousIndex,
  );
  const matchKind = variantSuffix ? "variant" : "exact";
  return {
    matchKind,
    exactFullName:
      !variantSuffix &&
      parsedTitle.tokens.length === query.tokens.length &&
      extraCapacities === 0,
    contiguousMatch: query.tokens.length === 0 || contiguousIndex >= 0,
    matchedTokens: query.tokens.length,
    extraNameTokens: Math.max(
      0,
      parsedTitle.tokens.length - query.tokens.length,
    ),
    firstMatchIndex:
      query.tokens.length === 0
        ? 0
        : contiguousIndex >= 0
          ? contiguousIndex
          : Number.MAX_SAFE_INTEGER,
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
    indexed.parsedName.tokens,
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
    const altMatch = evaluateTitle(alternative, query, extraCapacities);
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
  query: ParsedText,
): CandidateScore | undefined {
  if (model.status !== "published") return undefined;
  const indexed = indexCatalogModel(model);
  if (!query.capacitiesGb.every((gb) => indexed.capacitiesGb.has(gb))) {
    return undefined;
  }

  const extraCapacities = [...indexed.capacitiesGb].filter(
    (gb) => !query.capacitiesGb.includes(gb),
  ).length;

  const canonical = evaluateTitle(indexed.parsedName, query, extraCapacities);
  if (canonical) {
    return scoreFromTitle(indexed, canonical, true, extraCapacities);
  }

  const alternative = bestAlternativeScore(indexed, query, extraCapacities);
  if (alternative) return alternative;

  return evaluateCombinedFields(indexed, query, extraCapacities);
}

function rankMetrics(candidate: CandidateScore): readonly number[] {
  return [
    KIND_PRIORITY[candidate.item.matchKind],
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

function compareCandidates(a: CandidateScore, b: CandidateScore): number {
  const left = rankMetrics(a);
  const right = rankMetrics(b);
  for (let index = 0; index < left.length; index += 1) {
    const diff = (left[index] ?? 0) - (right[index] ?? 0);
    if (diff !== 0) return diff;
  }
  return (
    compareCodePoint(a.normalizedName, b.normalizedName) ||
    compareCodePoint(a.item.modelId, b.item.modelId)
  );
}

export function matchCatalogModels(
  rawQuery: unknown,
  rawModels: unknown,
): TextMatchResult {
  const query = searchQuerySchema.parse(rawQuery);
  const models = searchableCatalogModelsSchema.parse(rawModels);
  const parsedQuery = parseSearchText(query);

  if (
    parsedQuery.tokens.length === 0 &&
    parsedQuery.capacitiesGb.length === 0
  ) {
    return { query, normalizedQuery: "", matches: [] };
  }

  const scored: CandidateScore[] = [];
  for (const model of models) {
    const candidate = scoreModel(model, parsedQuery);
    if (candidate) scored.push(candidate);
  }
  scored.sort(compareCandidates);

  return {
    query,
    normalizedQuery: parsedQuery.normalized,
    matches: scored.map((entry) => entry.item),
  };
}

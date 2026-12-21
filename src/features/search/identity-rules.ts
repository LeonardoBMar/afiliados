import {
  extractCategoryRequirements,
  extractLineRoleHints,
  matchesCategoryRequirement,
} from "./model-index";
import type { CategoryRequirement, IndexedCatalogModel } from "./model-index";

import type { ParsedText } from "./normalize";
import type { SearchableCatalogModel, SearchableCatalogRole } from "./schemas";

const modelVariantSuffixes = new Set([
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

export type QueryContext = {
  parsed: ParsedText;
  categoryRequirements: readonly CategoryRequirement[];
  lineRoleHints: readonly SearchableCatalogRole[];
  requiredVariantPairs: readonly (readonly [string, string])[];
};

function extractRequiredVariantPairs(
  tokens: readonly string[],
): (readonly [string, string])[] {
  const pairs: (readonly [string, string])[] = [];
  for (let index = 0; index < tokens.length - 1; index += 1) {
    const code = tokens[index];
    const suffix = tokens[index + 1];
    if (
      code &&
      suffix &&
      /^\d{3,5}$/.test(code) &&
      modelVariantSuffixes.has(suffix)
    ) {
      pairs.push([code, suffix]);
    }
  }
  return pairs;
}

export function buildQueryContext(parsed: ParsedText): QueryContext {
  return {
    parsed,
    categoryRequirements: extractCategoryRequirements(parsed.tokens),
    lineRoleHints: extractLineRoleHints(parsed.tokens),
    requiredVariantPairs: extractRequiredVariantPairs(parsed.tokens),
  };
}

export function satisfiesCategoryConstraints(
  model: SearchableCatalogModel,
  requirements: readonly CategoryRequirement[],
): boolean {
  if (requirements.length === 0) return true;
  return requirements.some((req) => matchesCategoryRequirement(model, req));
}

function hasVariantPairInIdentity(
  indexed: IndexedCatalogModel,
  code: string,
  suffix: string,
): boolean {
  if (suffix === "ti" && indexed.model.role !== "graphics") return false;
  const identities = [indexed.primaryName, ...indexed.parsedAlternatives];
  return identities.some(({ tokens }) =>
    tokens.some((token, i) => token === code && tokens[i + 1] === suffix),
  );
}

export function satisfiesVariantIdentity(
  indexed: IndexedCatalogModel,
  pairs: readonly (readonly [string, string])[],
): boolean {
  return pairs.every(([code, suffix]) =>
    hasVariantPairInIdentity(indexed, code, suffix),
  );
}

export function hasDivergentLineRole(
  model: SearchableCatalogModel,
  context: QueryContext,
): boolean {
  if (context.categoryRequirements.length > 0) return false;
  if (context.lineRoleHints.length === 0) return false;
  return !context.lineRoleHints.includes(model.role);
}

export function matchesOnlyCompatibilityClause(
  indexed: IndexedCatalogModel,
  queryTokens: readonly string[],
): boolean {
  if (queryTokens.length === 0) return false;
  if (indexed.primaryName.tokens.length === indexed.parsedName.tokens.length) {
    return false;
  }
  return queryTokens.every(
    (token) => !indexed.primaryName.tokens.includes(token),
  );
}

export function hasSuffixAfterNumericCode(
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
      modelVariantSuffixes.has(next) &&
      !querySet.has(next)
    ) {
      return true;
    }
  }
  return false;
}

export function hasUnrequestedVariantSuffix(
  nameTokens: readonly string[],
  queryTokens: readonly string[],
  contiguousIndex: number,
): boolean {
  const querySet = new Set(queryTokens);
  if (contiguousIndex >= 0) {
    const afterContiguous = nameTokens[contiguousIndex + queryTokens.length];
    if (
      afterContiguous &&
      modelVariantSuffixes.has(afterContiguous) &&
      !querySet.has(afterContiguous)
    ) {
      return true;
    }
  }
  return hasSuffixAfterNumericCode(nameTokens, querySet);
}

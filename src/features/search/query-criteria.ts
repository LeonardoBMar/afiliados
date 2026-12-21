import { parseBrlBudget } from "@/lib/brl-budget";
import { stripDiacriticsAndCase } from "./normalize";
import {
  queryCriteriaInputSchema,
  removalInputSchema,
} from "./price-criteria-schemas";
import type {
  PriceCeilingCriterion,
  QueryPriceCeilingResult,
} from "./price-criteria-schemas";

const nonWhitespaceToken = /\S+/g;
const attachedBrlPrefix = /^r\$/i;
const signedBrlPrefix = /^[-−+]r\$/i;
const numericLikeToken = /^[-−+]?\d/;
const pureNumberToken = /^\d+(?:[.,]\d+)*$/;
const attachedUnit = /^\d+(?:[.,]\d+)?([a-z%/]+)$/;

const currencySuffix = new Set(["reais", "real"]);
const maxTriggers = new Set(["maximo", "max", "max."]);
const rangeConnectors = new Set(["ou", "a", "-", "–", "—", "/", "e"]);
const signOnly = new Set(["-", "−", "+"]);
const comparativeBounds = new Set(["acima", "abaixo", "mais", "menos"]);
const minBounds = new Set(["minimo", "min", "min."]);
const boundPrepositionLeads = new Set(
  "acima abaixo menos mais partir minimo maximo".split(" "),
);
const technicalUnits = new Set(
  [
    "b kb mb gb tb pb giga gigas gigabyte gigabytes tera teras terabyte terabytes mega megas megabyte megabytes",
    "hz khz mhz ghz mt/s mts mb/s mbs gb/s gbs mbps gbps kbps fps rpm dpi cpi ips ms ns us",
    "w watt watts kw v volt volts a mah wh va kva db dba",
    "mm cm m pol polegada polegadas g gr grama gramas kg quilo quilos l litro litros %",
    "bit bits core cores nucleo nucleos thread threads slot slots fan fans ventoinha ventoinhas",
    "botao botoes cooler coolers conector conectores modulo modulos unidade unidades pente pentes p",
    "baia baias porta portas pino pinos ano anos mes meses dia dias hora horas h min minuto minutos seg segundo segundos",
  ]
    .join(" ")
    .split(" "),
);
const unsupportedCurrencyOrScale = new Set(
  "mil k mi milhao milhoes bi bilhao bilhoes usd us$ eur € £ gbp brl dolar dolares euro euros libra libras $".split(
    " ",
  ),
);

type QueryToken = {
  readonly raw: string;
  readonly folded: string;
  readonly start: number;
  readonly end: number;
};
type Tokens = readonly QueryToken[];
type TriggerMatch = {
  readonly startIndex: number;
  readonly amountIndex: number;
  readonly requiresCurrency: boolean;
};
type ParsedAmount = {
  readonly cents: number;
  readonly endIndex: number;
  readonly hasExplicitCurrency: boolean;
};
type ValidCandidate = {
  readonly startIndex: number;
  readonly endIndex: number;
  readonly cents: number;
};
type CandidateEvaluation = "skip" | "invalid" | ValidCandidate;

export {
  queryCriteriaInputSchema,
  priceCeilingCriterionSchema,
  queryPriceCeilingResultSchema,
} from "./price-criteria-schemas";
export type {
  PriceCeilingCriterion,
  QueryPriceCeilingResult,
} from "./price-criteria-schemas";
function tokenizeQuery(query: string): Tokens {
  const tokens: QueryToken[] = [];
  for (const match of query.matchAll(nonWhitespaceToken)) {
    const raw = match[0];
    const start = match.index;
    tokens.push({
      raw,
      folded: stripDiacriticsAndCase(raw),
      start,
      end: start + raw.length,
    });
  }
  return tokens;
}

export function sliceWithoutSpan(
  query: string,
  start: number,
  end: number,
): string {
  const before = query.slice(0, start).trim();
  const after = query.slice(end).trim();
  return before && after ? `${before} ${after}` : `${before}${after}`;
}

export function removePriceCeilingCriterion(
  rawQuery: unknown,
  rawCriterion: unknown,
): string {
  const { query, criterion } = removalInputSchema.parse({
    query: rawQuery,
    criterion: rawCriterion,
  });
  return sliceWithoutSpan(query, criterion.start, criterion.end);
}

function wordAt(tokens: Tokens, i: number) {
  return tokens[i]?.folded ?? "";
}
function cleanUnit(folded: string) {
  return folded.replace(/[.,;:!?)]+$/, "");
}
function isTechnicalUnit(t: QueryToken | undefined) {
  return t !== undefined && technicalUnits.has(cleanUnit(t.folded));
}
function isUnsupportedUnit(t: QueryToken | undefined) {
  return t !== undefined && unsupportedCurrencyOrScale.has(cleanUnit(t.folded));
}
function hasBrlPrefix(t: QueryToken) {
  return (
    t.folded === "r$" ||
    attachedBrlPrefix.test(t.raw) ||
    signedBrlPrefix.test(t.raw)
  );
}
function isPriceOrNumeric(t: QueryToken | undefined) {
  return (
    t !== undefined && (hasBrlPrefix(t) || numericLikeToken.test(t.folded))
  );
}
function isPureOrAttachedBrl(t: QueryToken | undefined) {
  return (
    t !== undefined &&
    (pureNumberToken.test(t.folded) || attachedBrlPrefix.test(t.raw))
  );
}

function matchAteTrigger(tokens: Tokens, i: number): TriggerMatch | undefined {
  if (wordAt(tokens, i) !== "ate") return undefined;
  const prev = wordAt(tokens, i - 1);
  const includeLead =
    prev === "por" ||
    (prev === "de" && !boundPrepositionLeads.has(wordAt(tokens, i - 2)));
  return {
    startIndex: includeLead ? i - 1 : i,
    amountIndex: i + 1,
    requiresCurrency: false,
  };
}

function matchNoMaximoTrigger(
  tokens: Tokens,
  i: number,
): TriggerMatch | undefined {
  if (wordAt(tokens, i) !== "no" || wordAt(tokens, i + 1) !== "maximo") {
    return undefined;
  }
  return {
    startIndex: wordAt(tokens, i - 1) === "por" ? i - 1 : i,
    amountIndex: i + 2,
    requiresCurrency: false,
  };
}

function matchPrecoMaximoTrigger(
  tokens: Tokens,
  i: number,
): TriggerMatch | undefined {
  if (wordAt(tokens, i) !== "preco" || !maxTriggers.has(wordAt(tokens, i + 1)))
    return undefined;
  return {
    startIndex: i,
    amountIndex: wordAt(tokens, i + 2) === "de" ? i + 3 : i + 2,
    requiresCurrency: false,
  };
}

function matchBareMaximoTrigger(
  tokens: Tokens,
  i: number,
): TriggerMatch | undefined {
  const prev = wordAt(tokens, i - 1);
  if (!maxTriggers.has(wordAt(tokens, i)) || prev === "no" || prev === "preco")
    return undefined;
  return {
    startIndex: i,
    amountIndex: wordAt(tokens, i + 1) === "de" ? i + 2 : i + 1,
    requiresCurrency: true,
  };
}

function matchTriggerAt(tokens: Tokens, i: number) {
  return (
    matchAteTrigger(tokens, i) ??
    matchNoMaximoTrigger(tokens, i) ??
    matchPrecoMaximoTrigger(tokens, i) ??
    matchBareMaximoTrigger(tokens, i)
  );
}

function readBrlInputAt(tokens: Tokens, i: number) {
  const token = tokens[i];
  if (!token) return undefined;
  if (token.folded === "r$") {
    const next = tokens[i + 1];
    return next
      ? { valueInput: `R$ ${next.raw}`, endIndex: i + 1, explicit: true }
      : undefined;
  }
  if (attachedBrlPrefix.test(token.raw)) {
    return {
      valueInput: token.raw.replace(attachedBrlPrefix, "R$"),
      endIndex: i,
      explicit: true,
    };
  }
  return { valueInput: token.raw, endIndex: i, explicit: false };
}

function parseAmountAt(tokens: Tokens, i: number): ParsedAmount | undefined {
  const input = readBrlInputAt(tokens, i);
  if (!input) return undefined;
  const parsed = parseBrlBudget(input.valueInput);
  if (parsed.cents === undefined) return undefined;

  const after = tokens[input.endIndex + 1];
  if (isTechnicalUnit(after) || isUnsupportedUnit(after)) return undefined;
  const hasSuffix = after !== undefined && currencySuffix.has(after.folded);
  return {
    cents: parsed.cents,
    endIndex: hasSuffix ? input.endIndex + 1 : input.endIndex,
    hasExplicitCurrency: hasSuffix || input.explicit,
  };
}

function isTechnicalLimitAttempt(tokens: Tokens, i: number) {
  const token = tokens[i];
  return (
    token !== undefined &&
    (technicalUnits.has(
      attachedUnit.exec(cleanUnit(token.folded))?.[1] ?? "",
    ) ||
      (pureNumberToken.test(token.folded) && isTechnicalUnit(tokens[i + 1])))
  );
}

function isCompetingPriceAt(tokens: Tokens, i: number) {
  return isPriceOrNumeric(tokens[i]) && !isTechnicalLimitAttempt(tokens, i);
}

function isInvalidPriceAttempt(tokens: Tokens, trigger: TriggerMatch) {
  const token = tokens[trigger.amountIndex];
  if (!token) return false;
  const hasCurrency = hasBrlPrefix(token);
  if (trigger.requiresCurrency && !hasCurrency) return false;
  const isSigned =
    signOnly.has(token.folded) &&
    isPriceOrNumeric(tokens[trigger.amountIndex + 1]);
  return hasCurrency || numericLikeToken.test(token.folded) || isSigned;
}

function evaluateTriggerCandidate(
  tokens: Tokens,
  trigger: TriggerMatch,
): CandidateEvaluation {
  const amount = parseAmountAt(tokens, trigger.amountIndex);
  if (amount) {
    if (trigger.requiresCurrency && !amount.hasExplicitCurrency) return "skip";
    return {
      startIndex: trigger.startIndex,
      endIndex: amount.endIndex,
      cents: amount.cents,
    };
  }
  if (isTechnicalLimitAttempt(tokens, trigger.amountIndex)) return "skip";
  return isInvalidPriceAttempt(tokens, trigger) ? "invalid" : "skip";
}

function hasTrailingConflict(tokens: Tokens, endIndex: number) {
  return (
    isCompetingPriceAt(tokens, endIndex + 1) ||
    (rangeConnectors.has(wordAt(tokens, endIndex + 1)) &&
      isCompetingPriceAt(tokens, endIndex + 2))
  );
}

function hasPrecedingRangeConflict(tokens: Tokens, startIndex: number) {
  if (startIndex < 2) return false;
  const valueIndex = currencySuffix.has(wordAt(tokens, startIndex - 1))
    ? startIndex - 2
    : startIndex - 1;
  if (!isPureOrAttachedBrl(tokens[valueIndex])) return false;

  const beforeValue = valueIndex - 1;
  const leadIndex =
    wordAt(tokens, beforeValue) === "r$" ? beforeValue - 1 : beforeValue;
  const lead = wordAt(tokens, leadIndex);
  return lead === "de" || lead === "entre";
}

function isExplicitBrlAt(tokens: Tokens, i: number) {
  const token = tokens[i];
  return (
    token !== undefined &&
    (hasBrlPrefix(token) ||
      (currencySuffix.has(token.folded) &&
        pureNumberToken.test(wordAt(tokens, i - 1))))
  );
}

function matchCompetingBoundValueIndex(tokens: Tokens, i: number) {
  const word = wordAt(tokens, i);
  const next = wordAt(tokens, i + 1);
  if (comparativeBounds.has(word) && next === "de") return i + 2;
  if (word === "a" && next === "partir" && wordAt(tokens, i + 2) === "de")
    return i + 3;
  if (minBounds.has(word)) return next === "de" ? i + 2 : i + 1;
  return word === "entre" ? i + 1 : undefined;
}

function isCompetingBoundAt(tokens: Tokens, i: number) {
  const valueIndex = matchCompetingBoundValueIndex(tokens, i);
  return valueIndex !== undefined && isCompetingPriceAt(tokens, valueIndex);
}

function hasCompetingPriceOrBound(
  tokens: Tokens,
  startIndex: number,
  endIndex: number,
) {
  return tokens.some(
    (_, i) =>
      (i < startIndex || i > endIndex) &&
      (isExplicitBrlAt(tokens, i) || isCompetingBoundAt(tokens, i)),
  );
}

function findUnambiguousCandidate(tokens: Tokens): ValidCandidate | undefined {
  let matched: ValidCandidate | undefined;
  for (let i = 0; i < tokens.length; i += 1) {
    const trigger = matchTriggerAt(tokens, i);
    if (!trigger) continue;
    const evaluation = evaluateTriggerCandidate(tokens, trigger);
    if (evaluation === "skip") continue;
    if (evaluation === "invalid" || matched !== undefined) return undefined;
    matched = evaluation;
  }
  if (!matched) return undefined;
  const hasConflict =
    hasTrailingConflict(tokens, matched.endIndex) ||
    hasPrecedingRangeConflict(tokens, matched.startIndex) ||
    hasCompetingPriceOrBound(tokens, matched.startIndex, matched.endIndex);
  return hasConflict ? undefined : matched;
}

export function extractPriceCeiling(
  rawQuery: unknown,
): QueryPriceCeilingResult {
  const originalQuery = queryCriteriaInputSchema.parse(rawQuery);
  const tokens = tokenizeQuery(originalQuery);
  const candidate = findUnambiguousCandidate(tokens);
  const startToken = candidate ? tokens[candidate.startIndex] : undefined;
  const endToken = candidate ? tokens[candidate.endIndex] : undefined;

  if (!candidate || !startToken || !endToken) {
    return {
      originalQuery,
      remainingQuery: originalQuery,
      priceCeiling: null,
    };
  }

  const priceCeiling: PriceCeilingCriterion = {
    maxPriceCents: candidate.cents,
    matchedText: originalQuery.slice(startToken.start, endToken.end),
    start: startToken.start,
    end: endToken.end,
  };
  const remainingQuery = sliceWithoutSpan(
    originalQuery,
    priceCeiling.start,
    priceCeiling.end,
  );
  return { originalQuery, remainingQuery, priceCeiling };
}

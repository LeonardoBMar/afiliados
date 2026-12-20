import { z } from "zod";
import { centsSchema, parseBrlBudget } from "../../lib/brl-budget";
import { stripDiacriticsAndCase } from "./normalize";

const NON_WHITESPACE_TOKEN = /\S+/g;
const ATTACHED_BRL_PREFIX = /^r\$/i;
const SIGNED_BRL_PREFIX = /^[-−+]r\$/i;
const NUMERIC_LIKE_TOKEN = /^[-−+]?\d/;
const PURE_NUMBER_TOKEN = /^\d+(?:[.,]\d+)*$/;
const ATTACHED_TECHNICAL_UNIT =
  /^\d+(?:[.,]\d+)?(?:b|kb|mb|gb|tb|pb|hz|khz|mhz|ghz|mts|mbs|gbs|mbps|gbps|kbps|fps|rpm|dpi|cpi|ips|ms|ns|us|w|watts?|kw|v|volts?|a|mah|wh|va|kva|db|dba|mm|cm|m|pol|g|gr|kg|l|%|p)$/;

const CURRENCY_SUFFIX = new Set(["reais", "real"]);
const MAX_TRIGGERS = new Set(["maximo", "max", "max."]);
const RANGE_CONNECTORS = new Set(["ou", "a", "-", "–", "—", "/", "e"]);
const SIGN_ONLY = new Set(["-", "−", "+"]);
const COMPARATIVE_BOUNDS = new Set(["acima", "abaixo", "mais", "menos"]);
const MIN_BOUNDS = new Set(["minimo", "min", "min."]);
const BOUND_PREPOSITION_LEADS = new Set(
  "acima abaixo menos mais partir minimo maximo".split(" "),
);
const TECHNICAL_UNITS = new Set(
  [
    "b kb mb gb tb pb giga gigas gigabyte gigabytes tera teras terabyte terabytes mega megas megabyte megabytes",
    "hz khz mhz ghz mt/s mts mb/s mbs gb/s gbs mbps gbps kbps fps rpm dpi cpi ips ms ns us",
    "w watt watts kw v volt volts a mah wh va kva db dba",
    "mm cm m pol polegada polegadas g gr grama gramas kg quilo quilos l litro litros %",
    "bit bits core cores nucleo nucleos thread threads slot slots fan fans ventoinha ventoinhas",
    "botao botoes cooler coolers conector conectores modulo modulos unidade unidades",
    "baia baias porta portas pino pinos ano anos mes meses dia dias hora horas h min minuto minutos seg segundo segundos",
  ]
    .join(" ")
    .split(" "),
);
const UNSUPPORTED_CURRENCY_OR_SCALE = new Set(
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

export const queryCriteriaInputSchema = z.string();

export const priceCeilingCriterionSchema = z
  .strictObject({
    maxPriceCents: centsSchema,
    matchedText: z.string().min(1),
    start: z.int().nonnegative(),
    end: z.int().positive(),
  })
  .refine(
    (c) => c.end > c.start && c.matchedText.length === c.end - c.start,
    "As posições do trecho reconhecido devem corresponder ao texto capturado.",
  );
export type PriceCeilingCriterion = z.infer<typeof priceCeilingCriterionSchema>;

function matchesSpanInQuery(query: string, criterion: PriceCeilingCriterion) {
  return (
    criterion.end <= query.length &&
    query.slice(criterion.start, criterion.end) === criterion.matchedText
  );
}

export const queryPriceCeilingResultSchema = z
  .strictObject({
    originalQuery: z.string(),
    remainingQuery: z.string(),
    priceCeiling: priceCeilingCriterionSchema.nullable(),
  })
  .superRefine((result, ctx) => {
    if (result.priceCeiling === null) {
      if (result.remainingQuery !== result.originalQuery) {
        ctx.addIssue({
          code: "custom",
          path: ["remainingQuery"],
          message:
            "Sem teto reconhecido, a consulta restante deve preservar a original.",
        });
      }
      return;
    }
    if (!matchesSpanInQuery(result.originalQuery, result.priceCeiling)) {
      ctx.addIssue({
        code: "custom",
        path: ["priceCeiling"],
        message:
          "O trecho reconhecido deve existir nas posições informadas da consulta original.",
      });
    }
  });
export type QueryPriceCeilingResult = z.infer<
  typeof queryPriceCeilingResultSchema
>;

const removalInputSchema = z
  .strictObject({
    query: queryCriteriaInputSchema,
    criterion: priceCeilingCriterionSchema,
  })
  .refine(
    ({ query, criterion }) => matchesSpanInQuery(query, criterion),
    "O critério informado não corresponde ao trecho da consulta original.",
  );

function tokenizeQuery(query: string): Tokens {
  const tokens: QueryToken[] = [];
  for (const match of query.matchAll(NON_WHITESPACE_TOKEN)) {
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

function sliceWithoutSpan(query: string, start: number, end: number): string {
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

const wordAt = (tokens: Tokens, i: number) => tokens[i]?.folded ?? "";
const cleanUnit = (folded: string) => folded.replace(/[.,;:!?)]+$/, "");
const isTechnicalUnit = (t: QueryToken | undefined) =>
  t !== undefined && TECHNICAL_UNITS.has(cleanUnit(t.folded));
const isUnsupportedUnit = (t: QueryToken | undefined) =>
  t !== undefined && UNSUPPORTED_CURRENCY_OR_SCALE.has(cleanUnit(t.folded));
const hasBrlPrefix = (t: QueryToken) =>
  t.folded === "r$" ||
  ATTACHED_BRL_PREFIX.test(t.raw) ||
  SIGNED_BRL_PREFIX.test(t.raw);
const isPriceOrNumeric = (t: QueryToken | undefined) =>
  t !== undefined && (hasBrlPrefix(t) || NUMERIC_LIKE_TOKEN.test(t.folded));
const isPureOrAttachedBrl = (t: QueryToken | undefined) =>
  t !== undefined &&
  (PURE_NUMBER_TOKEN.test(t.folded) || ATTACHED_BRL_PREFIX.test(t.raw));

function matchAteTrigger(tokens: Tokens, i: number): TriggerMatch | undefined {
  if (wordAt(tokens, i) !== "ate") return undefined;
  const prev = wordAt(tokens, i - 1);
  const includeLead =
    prev === "por" ||
    (prev === "de" && !BOUND_PREPOSITION_LEADS.has(wordAt(tokens, i - 2)));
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
  if (wordAt(tokens, i) !== "preco" || !MAX_TRIGGERS.has(wordAt(tokens, i + 1)))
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
  if (!MAX_TRIGGERS.has(wordAt(tokens, i)) || prev === "no" || prev === "preco")
    return undefined;
  return {
    startIndex: i,
    amountIndex: wordAt(tokens, i + 1) === "de" ? i + 2 : i + 1,
    requiresCurrency: true,
  };
}

const matchTriggerAt = (tokens: Tokens, i: number) =>
  matchAteTrigger(tokens, i) ??
  matchNoMaximoTrigger(tokens, i) ??
  matchPrecoMaximoTrigger(tokens, i) ??
  matchBareMaximoTrigger(tokens, i);

function readBrlInputAt(tokens: Tokens, i: number) {
  const token = tokens[i];
  if (!token) return undefined;
  if (token.folded === "r$") {
    const next = tokens[i + 1];
    return next
      ? { valueInput: `R$ ${next.raw}`, endIndex: i + 1, explicit: true }
      : undefined;
  }
  if (ATTACHED_BRL_PREFIX.test(token.raw)) {
    return {
      valueInput: token.raw.replace(ATTACHED_BRL_PREFIX, "R$"),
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
  const hasSuffix = after !== undefined && CURRENCY_SUFFIX.has(after.folded);
  return {
    cents: parsed.cents,
    endIndex: hasSuffix ? input.endIndex + 1 : input.endIndex,
    hasExplicitCurrency: hasSuffix || input.explicit,
  };
}

const isTechnicalLimitAttempt = (tokens: Tokens, i: number) => {
  const token = tokens[i];
  return (
    token !== undefined &&
    (ATTACHED_TECHNICAL_UNIT.test(token.folded) ||
      (PURE_NUMBER_TOKEN.test(token.folded) && isTechnicalUnit(tokens[i + 1])))
  );
};

const isCompetingPriceAt = (tokens: Tokens, i: number) =>
  isPriceOrNumeric(tokens[i]) && !isTechnicalLimitAttempt(tokens, i);

function isInvalidPriceAttempt(tokens: Tokens, trigger: TriggerMatch) {
  const token = tokens[trigger.amountIndex];
  if (!token) return false;
  const hasCurrency = hasBrlPrefix(token);
  if (trigger.requiresCurrency && !hasCurrency) return false;
  const isSigned =
    SIGN_ONLY.has(token.folded) &&
    isPriceOrNumeric(tokens[trigger.amountIndex + 1]);
  return hasCurrency || NUMERIC_LIKE_TOKEN.test(token.folded) || isSigned;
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

const hasTrailingConflict = (tokens: Tokens, endIndex: number) =>
  isCompetingPriceAt(tokens, endIndex + 1) ||
  (RANGE_CONNECTORS.has(wordAt(tokens, endIndex + 1)) &&
    isCompetingPriceAt(tokens, endIndex + 2));

function hasPrecedingRangeConflict(tokens: Tokens, startIndex: number) {
  if (startIndex < 2) return false;
  const valueIndex = CURRENCY_SUFFIX.has(wordAt(tokens, startIndex - 1))
    ? startIndex - 2
    : startIndex - 1;
  if (!isPureOrAttachedBrl(tokens[valueIndex])) return false;

  const beforeValue = valueIndex - 1;
  const leadIndex =
    wordAt(tokens, beforeValue) === "r$" ? beforeValue - 1 : beforeValue;
  const lead = wordAt(tokens, leadIndex);
  return lead === "de" || lead === "entre";
}

const isExplicitBrlAt = (tokens: Tokens, i: number) => {
  const token = tokens[i];
  return (
    token !== undefined &&
    (hasBrlPrefix(token) ||
      (CURRENCY_SUFFIX.has(token.folded) &&
        PURE_NUMBER_TOKEN.test(wordAt(tokens, i - 1))))
  );
};

function matchCompetingBoundValueIndex(tokens: Tokens, i: number) {
  const word = wordAt(tokens, i);
  const next = wordAt(tokens, i + 1);
  if (COMPARATIVE_BOUNDS.has(word) && next === "de") return i + 2;
  if (word === "a" && next === "partir" && wordAt(tokens, i + 2) === "de")
    return i + 3;
  if (MIN_BOUNDS.has(word)) return next === "de" ? i + 2 : i + 1;
  return word === "entre" ? i + 1 : undefined;
}

const isCompetingBoundAt = (tokens: Tokens, i: number) => {
  const valueIndex = matchCompetingBoundValueIndex(tokens, i);
  return valueIndex !== undefined && isCompetingPriceAt(tokens, valueIndex);
};

const hasCompetingPriceOrBound = (
  tokens: Tokens,
  startIndex: number,
  endIndex: number,
) =>
  tokens.some(
    (_, i) =>
      (i < startIndex || i > endIndex) &&
      (isExplicitBrlAt(tokens, i) || isCompetingBoundAt(tokens, i)),
  );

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

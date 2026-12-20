const GPU_MODEL_TOKEN =
  /^(rtx|gtx|rx|gt|arc)(\d{3,4})(ti|super|xt|xtx|gre|oc)?$/;
const NUMBER_WITH_SUFFIX_TOKEN =
  /^(\d{4,5})(x3d|ti|super|xt|xtx|gt|ge|kf|ks|oc|x|g|f|k|t)$/;
const RYZEN_SHORT_TOKEN = /^r([3579])$/;

const CAPACITY_EXPRESSION =
  /(?<![a-z0-9])([-−])?(\d+(?:[.,]\d+)?)\s*(tb|teras?|terabytes?|gb|gigas?|gigabytes?)\b/g;

const STOP_WORDS = new Set([
  "de",
  "do",
  "da",
  "dos",
  "das",
  "para",
  "com",
  "em",
]);

export type ParsedText = {
  normalized: string;
  tokens: readonly string[];
  capacitiesGb: readonly number[];
  hasInvalidCapacity: boolean;
};

export function splitCompatibilityClause(raw: string): string {
  const cleaned = stripDiacriticsAndCase(raw);
  const match = /\bpara\b/.exec(cleaned);
  return match ? cleaned.slice(0, match.index) : cleaned;
}

export function stripDiacriticsAndCase(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function normalizeCompoundTerms(text: string): string {
  return text
    .replace(/\bm[\s.-]*2\b/g, "m2")
    .replace(/\b(g?ddr)\s+([3-7]x?)\b/g, "$1$2")
    .replace(/\bwater\s+cooler\b/g, "watercooler")
    .replace(/\bair\s+cooler\b/g, "aircooler")
    .replace(/\b(\d+)\s*watts?\b/g, "$1w")
    .replace(/\b(\d+)\s*w\b/g, "$1w")
    .replace(/\b(\d+)\s*mm\b/g, "$1mm")
    .replace(/\b(\d+)\s*mt\/s\b/g, "$1mts")
    .replace(/\b(\d+)\s*mts\b/g, "$1mts")
    .replace(/\b(\d+)\s*mhz\b/g, "$1mhz")
    .replace(/\b(\d+)\s*hz\b/g, "$1hz");
}

function parseCapacityToGb(rawValue: string, unit: string): number | undefined {
  const isTb = unit.startsWith("t");
  const value =
    !isTb && /^[1-9]\d{0,2}\.\d{3}$/.test(rawValue)
      ? rawValue.replace(".", "")
      : rawValue;
  const [whole, fraction = ""] = value.split(/[.,]/);
  const decimals = isTb ? 3 : 0;
  if (/[1-9]/.test(fraction.slice(decimals))) return undefined;
  const gb = Number(whole + fraction.slice(0, decimals).padEnd(decimals, "0"));
  return Number.isSafeInteger(gb) && gb > 0 ? gb : undefined;
}

export function formatCapacityToken(capacityGb: number): string {
  if (capacityGb >= 1000 && capacityGb % 1000 === 0) {
    return `${capacityGb / 1000} tb`;
  }
  return `${capacityGb} gb`;
}

function expandToken(token: string): string[] {
  const ryzenMatch = RYZEN_SHORT_TOKEN.exec(token);
  if (ryzenMatch?.[1]) return ["ryzen", ryzenMatch[1]];

  const gpuMatch = GPU_MODEL_TOKEN.exec(token);
  if (gpuMatch?.[1] && gpuMatch[2]) {
    return gpuMatch[3]
      ? [gpuMatch[1], gpuMatch[2], gpuMatch[3]]
      : [gpuMatch[1], gpuMatch[2]];
  }

  const suffixMatch = NUMBER_WITH_SUFFIX_TOKEN.exec(token);
  if (suffixMatch?.[1] && suffixMatch[2]) {
    return [suffixMatch[1], suffixMatch[2]];
  }

  return [token];
}

function dropStopWords(
  tokens: readonly string[],
  hasCapacities: boolean,
): string[] {
  const significant = tokens.filter((token) => !STOP_WORDS.has(token));
  if (significant.length > 0 || hasCapacities) return significant;
  return [...tokens];
}

export function parseSearchText(raw: string): ParsedText {
  const cleaned = normalizeCompoundTerms(stripDiacriticsAndCase(raw));
  const capacities = new Set<number>();
  const invalidCapacities: string[] = [];
  const withoutCapacities = cleaned.replace(
    CAPACITY_EXPRESSION,
    (_match, sign: string | undefined, value: string, unit: string) => {
      if (sign !== undefined) {
        invalidCapacities.push(`-${value} ${unit}`);
        return " ";
      }
      const gb = parseCapacityToGb(value, unit);
      if (gb !== undefined) {
        capacities.add(gb);
        return " ";
      }
      invalidCapacities.push(`${value} ${unit}`);
      return " ";
    },
  );
  const rawTokens = withoutCapacities
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 0);
  const expanded = rawTokens.flatMap(expandToken);
  const capacitiesGb = [...capacities].sort((a, b) => a - b);
  const hasInvalidCapacity = invalidCapacities.length > 0;
  const tokens = dropStopWords(
    expanded,
    capacitiesGb.length > 0 || hasInvalidCapacity,
  );
  const parts = [
    ...tokens,
    ...capacitiesGb.map(formatCapacityToken),
    ...invalidCapacities,
  ];
  return {
    normalized: parts.join(" "),
    tokens,
    capacitiesGb,
    hasInvalidCapacity,
  };
}

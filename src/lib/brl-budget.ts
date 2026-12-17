import { z } from "zod";
import { formatBrlFromCents } from "./format-currency";

export const centsSchema = z.int().positive();

function digitsToCents(whole: string, fraction: string) {
  return Number(whole + fraction.padEnd(2, "0"));
}

export function readDecimalBudget(value: string | undefined) {
  if (value === undefined || !/^\d+(?:\.\d{1,2})?$/.test(value))
    return undefined;

  const [whole = "", fraction = ""] = value.split(".");
  const cents = digitsToCents(whole, fraction);
  return centsSchema.safeParse(cents).data;
}

export function parseBrlBudget(input: string) {
  const value = input.trim().replace(/^R\$\s*/, "");
  if (!value) return { error: "empty" } as const;

  const match = /^(-?)(\d+|\d{1,3}(?:\.\d{3})+)(?:,(\d+))?$/.exec(value);
  if (!match) return { error: "format" } as const;

  const [, sign, whole = "", fraction = ""] = match;
  if (fraction.length > 2) return { error: "precision" } as const;

  const cents = digitsToCents(whole.replaceAll(".", ""), fraction);
  if (sign === "-" || cents === 0) return { error: "nonpositive" } as const;
  if (!centsSchema.safeParse(cents).success) return { error: "limit" } as const;

  return { cents };
}

export type BrlBudgetError = NonNullable<
  ReturnType<typeof parseBrlBudget>["error"]
>;

export const brlBudgetErrors = {
  empty: "Informe um valor em reais.",
  nonpositive: "Informe um valor maior que zero.",
  format: "Use um valor em reais, como 4.500,50.",
  precision: "Use no máximo duas casas decimais.",
  limit: "O valor informado é alto demais.",
} satisfies Record<BrlBudgetError, string>;

export function readBrlBudget(input: string) {
  return parseBrlBudget(input).cents;
}

export function formatDecimalBudget(cents: number) {
  const digits = String(cents).padStart(3, "0");
  const whole = digits.slice(0, -2);
  const fraction = digits.slice(-2).replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole;
}

export function formatBrlBudget(cents: number) {
  const [whole = "", fraction] = formatDecimalBudget(cents).split(".");
  return fraction ? `${whole},${fraction.padEnd(2, "0")}` : whole;
}

export const brlBudgetShortcuts = [
  { cents: 300_000, shortLabel: "R$ 3 mil" },
  { cents: 400_000, shortLabel: "R$ 4 mil" },
  { cents: 500_000, shortLabel: "R$ 5 mil" },
] as const;

export function formatGroupedBrlBudget(cents: number) {
  return formatBrlFromCents(cents).slice(2).trimStart();
}

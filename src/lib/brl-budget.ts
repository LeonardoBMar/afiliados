import { z } from "zod";

const positiveSafeCentsSchema = z.int().positive();

export function readDecimalBudget(value: string | undefined) {
  if (value === undefined || !/^\d+(?:\.\d{1,2})?$/.test(value))
    return undefined;

  const [whole, fraction = ""] = value.split(".");
  const cents = Number(whole + fraction.padEnd(2, "0"));
  return positiveSafeCentsSchema.safeParse(cents).data;
}

export function readBrlBudget(input: string) {
  const value = input.trim().replace(/^R\$\s*/, "");
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(value))
    return undefined;

  return readDecimalBudget(value.replaceAll(".", "").replace(",", "."));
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

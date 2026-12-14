import assert from "node:assert/strict";
import { test } from "vitest";
import { formatBrlFromCents } from "../src/lib/format-currency.ts";

test("formata valores em reais sem perder centavos", () => {
  for (const [cents, expected] of [
    [0, "R$ 0,00"],
    [1, "R$ 0,01"],
    [-1, "-R$ 0,01"],
    [450050, "R$ 4.500,50"],
    [Number.MAX_SAFE_INTEGER - 1, "R$ 90.071.992.547.409,90"],
    [Number.MAX_SAFE_INTEGER, "R$ 90.071.992.547.409,91"],
    [Number.MIN_SAFE_INTEGER, "-R$ 90.071.992.547.409,91"],
  ]) {
    assert.equal(formatBrlFromCents(cents).replaceAll("\u00a0", " "), expected);
  }
});

test("rejeita frações de centavo e números fora do intervalo seguro", () => {
  for (const value of [0.1, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => formatBrlFromCents(value), RangeError);
  }
});

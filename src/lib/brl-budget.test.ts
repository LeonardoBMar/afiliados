import { expect, it } from "vitest";
import {
  brlBudgetErrors,
  brlBudgetShortcuts,
  formatBrlBudget,
  formatDecimalBudget,
  formatGroupedBrlBudget,
  parseBrlBudget,
  readBrlBudget,
  readDecimalBudget,
} from "./brl-budget";

it.each([
  ["4500", 450000],
  ["4.500", 450000],
  ["0004500", 450000],
  ["4500,5", 450050],
  ["4500,50", 450050],
  ["4.500,50", 450050],
  ["R$ 4.500,50", 450050],
  [" R$\u00a04.500,50 ", 450050],
  ["3.000,50", 300050],
  ["4419,99", 441999],
  ["0,01", 1],
  ["90.071.992.547.409,91", Number.MAX_SAFE_INTEGER],
  ["90071992547409,91", Number.MAX_SAFE_INTEGER],
])("converte %s em centavos exatos", (input, cents) => {
  expect(readBrlBudget(input)).toBe(cents);
});

it.each([
  "",
  "0",
  "-4500",
  "4500.50",
  "4.500,999",
  "12,345",
  "1e5",
  "4k",
  "3.00.000",
  "30.00,50",
  "90.071.992.547.409,92",
  "90071992547409,92",
])("deixa em aberto um valor monetário inválido (%s)", (input) => {
  expect(readBrlBudget(input)).toBeUndefined();
});

it.each([
  ["R$ 0,01", 1, "0.01", "0,01"],
  ["R$ 4.500,50", 450050, "4500.5", "4500,50"],
  [
    "R$ 90.071.992.547.409,91",
    Number.MAX_SAFE_INTEGER,
    "90071992547409.91",
    "90071992547409,91",
  ],
])(
  "preserva %s na ida e volta entre o campo, os centavos e a URL",
  (input, cents, decimal, field) => {
    expect(readBrlBudget(input)).toBe(cents);
    expect(formatDecimalBudget(cents)).toBe(decimal);
    expect(readDecimalBudget(decimal)).toBe(cents);
    expect(formatBrlBudget(cents)).toBe(field);
    expect(readBrlBudget(field)).toBe(cents);
  },
);

it.each(["0", "0.001", "-4500", "1e5", "4500,50", "90071992547409.92"])(
  "rejeita um teto inválido no formato da URL (%s)",
  (value) => {
    expect(readDecimalBudget(value)).toBeUndefined();
  },
);

it.each([
  ["", "empty"],
  [" R$ ", "empty"],
  ["00,00", "nonpositive"],
  ["-4500", "nonpositive"],
  ["4500.", "format"],
  ["4500,", "format"],
  ["4500.50", "format"],
  ["4.500,999", "precision"],
  ["90.071.992.547.409,92", "limit"],
])("classifica o erro monetário de %j como %s", (input, error) => {
  expect(parseBrlBudget(input)).toEqual({ error });
});

it("preserva os quatro formatos de orçamento entre domínio, URL, Vitrine e Guiado", () => {
  expect(formatDecimalBudget(441999)).toBe("4419.99");
  expect(formatBrlBudget(441999)).toBe("4419,99");
  expect(formatGroupedBrlBudget(441999)).toBe("4.419,99");
  expect(formatGroupedBrlBudget(400000)).toBe("4.000,00");
  expect(readBrlBudget(formatGroupedBrlBudget(441999))).toBe(441999);
});

it("fornece mensagens padrão para cada código de erro monetário", () => {
  expect(Object.keys(brlBudgetErrors)).toEqual([
    "empty",
    "nonpositive",
    "format",
    "precision",
    "limit",
  ]);
  expect(brlBudgetShortcuts.map((item) => item.cents)).toEqual([
    300_000, 400_000, 500_000,
  ]);
});

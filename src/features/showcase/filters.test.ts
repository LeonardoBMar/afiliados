import { expect, it } from "vitest";
import { guidedRequestSchema } from "../catalog/schemas";
import {
  guidedReviewHref,
  readCustomBudget,
  readShowcaseFilters,
  writeShowcaseFilters,
} from "./filters";

it("normaliza os filtros válidos de uma entrada direta e preserva os parâmetros restantes", () => {
  const input = new URLSearchParams(
    "jogo=valorant&prioridade=fluidez&orcamento=04419.90&origem=menu&origem=home",
  );
  const filters = readShowcaseFilters(input);

  expect(filters).toEqual({
    game: "valorant",
    priority: "fluidez",
    resolution: "1080p",
    budgetCents: 441990,
  });
  expect(writeShowcaseFilters(filters, input).toString()).toBe(
    "origem=menu&origem=home&jogo=valorant&orcamento=4419.9",
  );
});

it.each([
  ["1e3", undefined],
  ["0", undefined],
  ["-1", undefined],
  ["3.000,50", 300050],
  ["12,345", undefined],
  ["30.00,50", undefined],
  ["90071992547409,91", 9007199254740991],
  ["90071992547409,92", undefined],
  ["4419,99", 441999],
  ["0,01", 1],
])("lê o valor personalizado %s com precisão de centavos", (input, cents) => {
  expect(readCustomBudget(input)).toBe(cents);
});

it("descarta somente os filtros ambíguos ou inválidos", () => {
  const input = new URLSearchParams(
    "jogo=cs2&jogo=valorant&prioridade=qualidade&orcamento=4.500,21",
  );

  expect(
    writeShowcaseFilters(readShowcaseFilters(input), input).toString(),
  ).toBe("prioridade=qualidade");
});

it.each([
  [undefined, "/modo-guiado?jogo=valorant&prioridade=qualidade"],
  [441999, "/modo-guiado?jogo=valorant&prioridade=qualidade&orcamento=4419.99"],
])(
  "encaminha ao Guiado para revisar o perfil com orçamento %s",
  (budgetCents, url) => {
    const selection = {
      game: "valorant",
      priority: "qualidade",
      resolution: "1080p",
      ...(budgetCents === undefined ? {} : { budgetCents }),
    } as const;
    const href = guidedReviewHref(selection);
    const review = readShowcaseFilters(
      new URL(href, "https://kurotech.example").searchParams,
    );

    expect(href).toBe(url);
    expect(review).toMatchObject(selection);
    expect(guidedRequestSchema.safeParse(review).success).toBe(
      budgetCents !== undefined,
    );
  },
);

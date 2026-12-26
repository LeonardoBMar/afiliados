import { expect, it } from "vitest";
import { guidedRequestSchema } from "../catalog/schemas";
import { readGuidedAnswers } from "../recommendations/url-answers";
import {
  guidedReviewHref,
  readShowcaseFilters,
  writeShowcaseFilters,
} from "./filters";
import { showcaseFiltersSchema } from "./schemas";

it.each(["uso=estudo", "uso=estudo&perfil=cotidiano"])(
  "mantém o teto na vitrine de jogos ao receber %s",
  (query) => {
    const params = new URLSearchParams(query + "&orcamento=4420&origem=menu");
    const filters = showcaseFiltersSchema.parse(readShowcaseFilters(params));
    expect(filters).toEqual({
      game: "cs2",
      priority: "fluidez",
      resolution: "1080p",
      budgetCents: 442000,
    });
    const selected = { ...filters, game: "valorant" as const };
    const next = writeShowcaseFilters(selected, params);
    expect(next.get("origem")).toBe("menu");
    expect(readShowcaseFilters(next)).toEqual(selected);
  },
);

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
  [450050, "/modo-guiado?jogo=valorant&prioridade=qualidade&orcamento=4500.5"],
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
    const review = readGuidedAnswers(
      new URL(href, "https://kurotech.example").searchParams,
    );

    expect(href).toBe(url);
    expect(review).toStrictEqual(
      budgetCents === undefined
        ? { game: "valorant", priority: "qualidade" }
        : { game: "valorant", priority: "qualidade", budgetCents },
    );
    expect(
      guidedRequestSchema.safeParse({ ...review, resolution: "1080p" }).success,
    ).toBe(budgetCents !== undefined);
  },
);

it("transfere CS2 e fluidez explicitamente para revisão a partir da URL compacta da Home", () => {
  const filters = readShowcaseFilters(new URLSearchParams());

  expect(writeShowcaseFilters(filters).toString()).toBe("");
  expect(guidedReviewHref(filters)).toBe(
    "/modo-guiado?jogo=cs2&prioridade=fluidez",
  );
});

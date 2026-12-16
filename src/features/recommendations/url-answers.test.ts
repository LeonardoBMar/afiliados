import { expect, it } from "vitest";
import { readGuidedAnswers } from "./url-answers";

it("abre as três respostas quando a URL do Guiado está vazia", () => {
  expect(readGuidedAnswers(new URLSearchParams())).toStrictEqual({});
});

it.each([
  ["jogo=valorant", { game: "valorant" }],
  ["prioridade=qualidade", { priority: "qualidade" }],
  ["orcamento=4500", { budgetCents: 450000 }],
  ["jogo=cs2&orcamento=4420.01", { game: "cs2", budgetCents: 442001 }],
  [
    "jogo=valorant&prioridade=qualidade&orcamento=4500",
    { game: "valorant", priority: "qualidade", budgetCents: 450000 },
  ],
  [
    "jogo=cs2&prioridade=fluidez&orcamento=4420.01",
    { game: "cs2", priority: "fluidez", budgetCents: 442001 },
  ],
])("preenche apenas as respostas presentes em %s", (query, answers) => {
  expect(readGuidedAnswers(new URLSearchParams(query))).toStrictEqual(answers);
});

it.each([
  [
    "jogo=&prioridade=fluidez&orcamento=4500",
    { priority: "fluidez", budgetCents: 450000 },
  ],
  [
    "jogo=gta&prioridade=qualidade&orcamento=4500",
    { priority: "qualidade", budgetCents: 450000 },
  ],
  [
    "jogo=cs2&jogo=cs2&prioridade=qualidade&orcamento=4500",
    { priority: "qualidade", budgetCents: 450000 },
  ],
  [
    "jogo=valorant&prioridade=ultra&orcamento=4500",
    { game: "valorant", budgetCents: 450000 },
  ],
  [
    "jogo=cs2&prioridade=fluidez&prioridade=qualidade&orcamento=4500",
    { game: "cs2", budgetCents: 450000 },
  ],
  [
    "jogo=valorant&prioridade=qualidade&orcamento=4.500,50",
    { game: "valorant", priority: "qualidade" },
  ],
  [
    "jogo=cs2&prioridade=fluidez&orcamento=4500&orcamento=4500",
    { game: "cs2", priority: "fluidez" },
  ],
])(
  "mantém as respostas independentes quando há valor inválido ou repetido em %s",
  (query, answers) => {
    expect(readGuidedAnswers(new URLSearchParams(query))).toStrictEqual(
      answers,
    );
  },
);

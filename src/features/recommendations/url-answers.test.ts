import { expect, it } from "vitest";
import { desktopContext, readGuidedAnswers } from "./url-answers";

it("abre as três respostas quando a URL do Guiado está vazia", () => {
  expect(readGuidedAnswers(new URLSearchParams())).toStrictEqual({});
});

it("preserva a escolha de compra sem contaminar o perfil compartilhado", () => {
  const params = new URLSearchParams(
    "uso=estudo&perfil=cotidiano&orcamento=4300&modalidade=montado&pronto=1",
  );
  const profile = { purpose: "study-work", workload: "cotidiano" };
  expect(readGuidedAnswers(params)).toStrictEqual({
    ...profile,
    budgetCents: 430000,
    preference: "desktop",
    readyOnly: true,
  });
  expect(desktopContext("/modo-guiado", params)).toStrictEqual({
    profile,
    budgetCents: 430000,
  });
});

it.each([
  ["modalidade=montado&pronto=1&pronto=1", { preference: "desktop" }],
  ["modalidade=montado&modalidade=pecas&pronto=1", {}],
  ["modalidade=pecas&pronto=1", { preference: "parts" }],
  ["modalidade=comparar", { preference: "compare" }],
  ["modalidade=invalida", {}],
  ["jogo=cs2&modalidade=montado", { game: "cs2", preference: "desktop" }],
  [
    "uso=estudo&perfil=multitarefa&orcamento=4620.01",
    { purpose: "study-work", workload: "multitarefa", budgetCents: 462001 },
  ],
  [
    "uso=estudo&perfil=cotidiano&jogo=cs2&orcamento=4000",
    { budgetCents: 400000 },
  ],
  ["uso=estudo", { purpose: "study-work" }],
  [
    "uso=estudo&perfil=outro&orcamento=4420",
    { purpose: "study-work", budgetCents: 442000 },
  ],
  ["uso=estudo&perfil=multitarefa&perfil=cotidiano", { purpose: "study-work" }],
  ["uso=estudo&uso=estudo&perfil=cotidiano", {}],
  ["perfil=cotidiano", {}],
  ["uso=estudo&perfil=multitarefa&prioridade=fluidez", {}],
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

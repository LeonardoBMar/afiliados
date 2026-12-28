import { expect, it } from "vitest";
import { readFilters, searchUrl } from "./navigation";

it("preserva lojas distintas, teto em reais e ordem entre cartão e detalhe", () => {
  const params = new URLSearchParams(
    "loja=loja-a&loja=loja-a&loja=loja-b&precoMax=1899,90&ordem=menor-preco&estoque=1",
  );
  const result = readFilters(params);
  if (!result.success) throw result.error;
  expect(result.data).toMatchObject({
    stores: ["loja-a", "loja-b"],
    maxPriceCents: 189990,
    order: "price-asc",
    inStock: true,
  });
  const url = new URL(
    searchUrl("gpu", "gpu-4060", undefined, result.data),
    "https://kurotech.example",
  );
  expect(readFilters(url.searchParams)).toEqual(result);
});
it.each([
  "estoque=2",
  "ofertas=0",
  "precoMax=12,001",
  "precoMin=2000&precoMax=1000",
  "ordem=desc&ordem=menor-preco",
  "loja=",
])("rejeita o filtro inválido %s", (text) => {
  expect(readFilters(new URLSearchParams(text)).success).toBe(false);
});
it("recupera a loja e a ordem ao remover apenas o preço inválido", () => {
  const result = readFilters(
    new URLSearchParams("loja=loja-a&precoMax=x&ordem=maior-preco"),
  );
  if (result.success) throw Error("Preço inválido aceito");
  expect(result.recovered).toMatchObject({
    stores: ["loja-a"],
    order: "price-desc",
  });
});
it("mantém o teto válido mesmo com erros de preço mínimo e estoque", () => {
  const result = readFilters(
    new URLSearchParams("loja=loja-b&precoMax=1850&precoMin=x&estoque=2"),
  );
  if (result.success) throw Error("Filtros inválidos aceitos");
  expect(result.recovered).toMatchObject({
    stores: ["loja-b"],
    maxPriceCents: 185000,
  });
});

it("preserva somente o cenário explícito de comparação ao gerar o retorno da busca", () => {
  const route = "categoria=computador&cenario=comparacao";
  const result = readFilters(new URLSearchParams(route));
  if (!result.success) throw result.error;
  expect(searchUrl("", undefined, undefined, result.data)).toBe(
    "/busca?" + route,
  );
  for (const query of [
    "cenario=falha",
    "cenario=comparacao&cenario=comparacao",
  ]) {
    const parsed = readFilters(new URLSearchParams(query));
    if (!parsed.success) throw parsed.error;
    expect(searchUrl("", undefined, undefined, parsed.data)).toBe("/busca");
  }
});

import { expect, it } from "vitest";
import { desktopContext } from "@/features/recommendations/url-answers";
import { desktopNavigation as resolveNavigation } from "./desktop-navigation";

function desktopNavigation(path: string, params: URLSearchParams) {
  return resolveNavigation(path, params, desktopContext(path, params));
}

it("abre o catálogo de PCs sem inferir o perfil da vitrine na Home neutra", () => {
  expect(
    desktopNavigation("/", new URLSearchParams("vitrineCenario=empty")),
  ).toEqual({
    href: "/busca?categoria=computador",
  });
});

it.each([
  ["", "search"],
  ["categoria=computador", "build"],
  ["q=pc+montado", "build"],
  ["q=pc+montado&categoria=monitor", "search"],
  ["q=mouse&categoria=computador", "search"],
  ["q=pc+montado&q=mouse", "search"],
  ["categoria=computador&categoria=monitor", "search"],
  ["categoria=computador&ofertas=1", "offers"],
  ["categoria=computador&pagina=invalida", "build"],
])("identifica a seção em /busca?%s", (query, section) => {
  expect(desktopNavigation("/busca", new URLSearchParams(query)).section).toBe(
    section,
  );
});

it("leva finalidade e teto da Busca sem copiar a consulta ou referências de seleção", () => {
  const params = new URLSearchParams(
    "finalidade=CS2+%C2%B7+1080p+%C2%B7+Mais+FPS&precoMax=4500,10&q=monitor&origem=guiado&pagina=2",
  );
  expect(desktopNavigation("/busca", params).href).toBe(
    "/busca?precoMax=4500%2C10&categoria=computador&finalidade=CS2+%C2%B7+1080p+%C2%B7+Mais+FPS",
  );
});

it.each([
  ["uso=estudo&perfil=cotidiano", "Estudo e trabalho · cotidiano"],
  ["uso=estudo&perfil=multitarefa", "Estudo e trabalho · multitarefa"],
  ["jogo=cs2&prioridade=fluidez", "CS2 · 1080p · Mais FPS"],
  ["jogo=cs2&prioridade=qualidade", "CS2 · 1080p · Melhor imagem"],
  ["jogo=valorant&prioridade=fluidez", "Valorant · 1080p · Mais FPS"],
  ["jogo=valorant&prioridade=qualidade", "Valorant · 1080p · Melhor imagem"],
])(
  "converte o perfil e o teto públicos do Guiado para a Busca em %s",
  (answers, label) => {
    const params = new URLSearchParams(
      answers + "&orcamento=4420.05&guiadoCenario=empty",
    );
    const { href } = desktopNavigation("/modo-guiado", params);
    expect(new URL(href, "https://example.org").searchParams).toEqual(
      new URLSearchParams({
        precoMax: "4420,05",
        categoria: "computador",
        finalidade: label,
      }),
    );
  },
);

it.each([
  ["/", "jogo=valorant&orcamento=3000", "Valorant · 1080p · Mais FPS"],
  ["/", "prioridade=qualidade&orcamento=3000", "CS2 · 1080p · Melhor imagem"],
  ["/", "orcamento=3000", null],
  ["/modo-guiado", "jogo=cs2&orcamento=3000", null],
  ["/modo-guiado", "uso=estudo&perfil=cotidiano&jogo=cs2&orcamento=3000", null],
])(
  "considera apenas respostas válidas na origem %s?%s",
  (path, query, profile) => {
    const { href } = desktopNavigation(path, new URLSearchParams(query));
    const params = new URL(href, "https://example.org").searchParams;
    expect(params.get("precoMax")).toBe("3000");
    expect(params.get("finalidade")).toBe(profile);
  },
);

it.each([
  ["precoMin=2500&precoMax=5500", "2500", "4500"],
  ["precoMin=4500", "4500", "4500"],
  ["precoMin=5000", null, "4500"],
  ["precoMax=3500", null, "3500"],
])("combina o teto da consulta com a faixa %s", (range, min, max) => {
  const params = new URLSearchParams("q=pc+montado+até+4500&" + range);
  const { href } = desktopNavigation("/busca", params);
  const target = new URL(href, "https://example.org").searchParams;
  expect(target.get("precoMin")).toBe(min);
  expect(target.get("precoMax")).toBe(max);
  expect(target.has("q")).toBe(false);
});

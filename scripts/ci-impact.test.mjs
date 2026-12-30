import { expect, it } from "vitest";
import { selectDevelopment } from "./ci-impact.mjs";

it("une smoke, produto e guiado em um único filtro", () => {
  const { grep } = selectDevelopment([
    "src/features/product/gallery.tsx",
    "src/features/guided-setup/form.tsx",
  ]);
  const filter = new RegExp(grep);
  for (const name of [
    "header.e2e.ts x @smoke",
    "produto.e2e.ts x",
    "bancada.e2e.ts x",
    "saida-produto.e2e.ts x",
    "modo-guiado-orcamento.e2e.ts x",
    "personalizar-modo-guiado.e2e.ts x",
    "metricas-modo-guiado.e2e.ts x",
    "recuperacao-modo-guiado.e2e.ts x",
    "saida-modo-guiado.e2e.ts x",
  ])
    expect(name).toMatch(filter);
  expect("header.e2e.ts x").not.toMatch(filter);
  expect(selectDevelopment(["src/features/product/gallery.tsx"]).grep).not.toBe(
    grep,
  );
  expect(selectDevelopment([]).grep).toBe("@smoke");
});

it("inclui o retorno pela pesquisa global quando só o produto mudou", () => {
  const { grep } = selectDevelopment([
    "src/features/product/product-return.tsx",
  ]);
  expect(grep).toBeDefined();
  expect("pesquisa-global.e2e.ts").toMatch(new RegExp(grep));
  expect("perifericos.e2e.ts").toMatch(new RegExp(grep));
});

it("inclui a Busca local e suas integrações", () => {
  const { grep } = selectDevelopment(["src/features/search/offer-panel.tsx"]);
  expect(grep).toBeDefined();
  for (const file of [
    "busca",
    "bancada",
    "comparacao",
    "perifericos",
    "selecao",
    "pesquisa-global",
    "produto",
    "radar",
    "personalizar-modo-guiado",
    "sessao-modo-guiado",
  ])
    expect(file + ".e2e.ts").toMatch(new RegExp(grep));
});

it.each(
  [
    null,
    ["src/features/guided-personalization/actions.ts"],
    ["src/features/product-personalization/actions.ts"],
    ["src/features/catalog/desktop-exit.ts"],
    ["src/features/recommendations/modality-decision.ts"],
    ["src/server/catalog/guided-modalities.ts"],
    ["src/features/search/global-search.tsx"],
    ["src/features/navigation/logo.tsx"],
    ["src/components/ui/button.tsx"],
    ["src/features/product/item.ts", "unknown/new.ts"],
    ["package.json"],
  ].map((files) => ({ files })),
)("volta à suíte integral para $files", ({ files }) => {
  const selection = selectDevelopment(files);
  expect(selection.grep).toBeUndefined();
  expect(selection.reason).toMatch(/integral/);
});

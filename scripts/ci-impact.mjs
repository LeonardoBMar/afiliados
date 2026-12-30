const areas = [
  {
    name: "Busca",
    path: /^src\/(app\/\(dev\)\/busca\/|features\/search\/(offer-panel|comparison-table|filter-group|mobile-filters|results|sort-summary)\.tsx$)/,
    specs: [
      "bancada",
      "busca",
      "comparacao",
      "perifericos",
      "selecao",
      "pesquisa-global",
      "produto",
      "radar",
      "personalizar-modo-guiado",
      "sessao-modo-guiado",
      "seo",
      "minha-build",
    ],
  },
  {
    name: "Produto",
    path: /^src\/(features\/product|app\/\(dev\)\/(api\/)?produto)\//,
    specs: [
      "bancada",
      "produto",
      "minha-build",
      "busca",
      "pesquisa-global",
      "comparacao",
      "perifericos",
      "card",
      "selecao",
    ],
  },
  {
    name: "Guiado",
    path: /^src\/(features\/guided-setup|app\/\(dev\)\/(api\/)?modo-guiado)\//,
    specs: [
      "bancada",
      "modo-guiado",
      "personalizar-modo-guiado",
      "modo-guiado-orcamento",
      "busca",
      "minha-build-painel",
      "pesquisa-global",
      "showcase-filters",
    ],
  },
];
export function selectDevelopment(files) {
  if (!files)
    return {
      reason: "Regressão integral por base ou alterações indisponíveis",
    };
  const names = new Set();
  const filters = new Set(["@smoke"]);
  for (const file of files) {
    const area = areas.find(({ path }) => path.test(file));
    if (!area)
      return {
        reason:
          "Regressão integral por impacto compartilhado ou desconhecido: " +
          file,
      };
    names.add(area.name);
    for (const spec of area.specs) filters.add(spec + "[.]e2e[.]ts");
  }
  return {
    reason: ["@smoke", ...names].join(" + "),
    grep: [...filters].join("|"),
  };
}

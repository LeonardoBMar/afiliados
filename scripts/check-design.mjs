import { readFileSync, realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { checkCatalogAndBranding } from "./design/check-catalog.mjs";
import { runRegressionSelfChecks } from "./design/check-regressions.mjs";
import { verifyDesignSystem } from "./design/check-tokens.mjs";

export { runRegressionSelfChecks, verifyDesignSystem };

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  const baseline = {
    designMarkdown: readFileSync("DESIGN.md", "utf8"),
    tokensCss: readFileSync("src/styles/tokens.css", "utf8"),
    layoutSource: readFileSync("src/app/layout.tsx", "utf8"),
  };

  verifyDesignSystem(baseline);
  runRegressionSelfChecks(baseline);
  checkCatalogAndBranding(baseline);
  console.log(
    "Cores, fontes, seletores, namespaces, tipografia, espaçamento, raios e movimento verificados bidirecionalmente.",
  );
}

import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { ESLint } from "eslint";
import { TEST_FILE } from "./architecture/analyze-dependencies.mjs";
import { audit } from "./audit-conventions.mjs";

const eslint = new ESLint();
const baseline = process.argv[2];
if (!baseline) throw new Error("Informe o diretório da base com src/.");

async function measure(directory) {
  const { stats, violations } = audit(directory);
  const counts = new Map();
  for (const relative of readdirSync(path.join(directory, "src"), {
    recursive: true,
  })) {
    if (!/\.(ts|tsx|mts)$/.test(relative) || TEST_FILE.test(relative)) continue;
    // Apply the current project's configuration to both trees at the same logical paths.
    const filePath = path.join("src", relative);
    const source = readFileSync(path.join(directory, filePath), "utf8");
    const [result] = await eslint.lintText(source, { filePath });
    if (!result || result.fatalErrorCount) throw new Error(filePath);
    for (const issue of result.messages) {
      const label =
        issue.ruleId === "kuro/conventions" ? issue.message : issue.ruleId;
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
  }
  return {
    stats,
    modules: violations.length,
    lint: Object.fromEntries(counts),
  };
}

console.log(
  JSON.stringify(
    { before: await measure(baseline), after: await measure(".") },
    null,
    2,
  ),
);

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  analyzeArchitecture,
  TEST_FILE,
} from "./architecture/analyze-dependencies.mjs";
import {
  ALLOWED_FEATURE_DEPENDENCIES,
  CODE_EXTENSIONS,
  TEMPORARY_EXCEPTIONS,
} from "./architecture/boundary-rules.mjs";
import { extractDependencies } from "./architecture/extract-dependencies.mjs";
import { resolveModule, toPosix } from "./architecture/resolve-module.mjs";

export {
  ALLOWED_FEATURE_DEPENDENCIES,
  TEMPORARY_EXCEPTIONS,
  analyzeArchitecture,
  extractDependencies,
  resolveModule,
};

function walkSourceFiles(directory, rootDir, files = new Map()) {
  if (!existsSync(directory)) return files;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) walkSourceFiles(fullPath, rootDir, files);
    else if (entry.isFile() && CODE_EXTENSIONS.test(entry.name)) {
      const relativePath = toPosix(path.relative(rootDir, fullPath));
      if (!TEST_FILE.test(relativePath))
        files.set(relativePath, readFileSync(fullPath, "utf8"));
    }
  }
  return files;
}

export function checkProjectArchitecture(rootDir = process.cwd()) {
  return analyzeArchitecture(
    walkSourceFiles(path.join(rootDir, "src"), rootDir),
    { checkStaleExceptions: true },
  );
}

function main() {
  const { violations } = checkProjectArchitecture();
  if (violations.length > 0) {
    for (const violation of violations)
      console.error(
        `[${violation.rule}] ${violation.file}:${violation.line} (${violation.syntax}/${violation.mode}) — ${violation.message}`,
      );
    process.exit(1);
  }
  console.log(
    "Limites arquiteturais verificados: camadas, dependências entre features, tipos vs. execução e ausência de ciclos.",
  );
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  main();

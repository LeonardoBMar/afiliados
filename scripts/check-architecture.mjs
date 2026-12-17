import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const CODE_EXTENSIONS = /\.[cm]?[jt]sx?$/;
const TEST_FILE = /\.(test|spec|e2e)\.[cm]?[jt]sx?$/;
const RESOLVE_EXTENSIONS = [
  "",
  ".ts",
  ".tsx",
  ".mts",
  ".mjs",
  ".js",
  ".jsx",
  ".cjs",
  "/index.ts",
  "/index.tsx",
  "/index.mts",
  "/index.mjs",
  "/index.js",
];

const UI_PACKAGES = new Set(["react", "react-dom", "lucide-react"]);

const UI_FEATURES = new Set([
  "appearance",
  "design-system",
  "footer",
  "guided-setup",
  "home",
  "institutional",
  "navigation",
  "radar",
  "showcase",
]);

export const ALLOWED_FEATURE_DEPENDENCIES = {
  admin: new Set(["catalog"]),
  appearance: new Set(),
  catalog: new Set(),
  "design-system": new Set(["appearance", "footer", "home", "navigation"]),
  footer: new Set(["appearance"]),
  "guided-setup": new Set(["catalog", "recommendations"]),
  home: new Set(["navigation"]),
  institutional: new Set(["appearance"]),
  navigation: new Set(["appearance"]),
  radar: new Set(["catalog"]),
  recommendations: new Set(["catalog"]),
  showcase: new Set(["catalog", "recommendations"]),
};

const ALLOWED_MOCK_ADAPTERS = new Set([
  "src/server/catalog/development-source.ts",
  "src/features/radar/dal.ts",
]);

export const TEMPORARY_EXCEPTIONS = [
  {
    from: "src/features/guided-setup/form/guided-preferences.tsx",
    to: "src/features/showcase/game-scenery.tsx",
    mode: "runtime",
    reason: "Temporário até mover GameScenery para src/components/games/.",
  },
  {
    from: "src/features/radar/radar-demo-link.tsx",
    to: "src/features/showcase/filters.ts",
    mode: "runtime",
    reason: "Temporário de demonstração até /busca ficar disponível em M04.",
  },
];

function toPosix(filePath) {
  return filePath.replaceAll("\\", "/");
}

function scriptKindFor(filePath) {
  if (filePath.endsWith(".tsx")) return ts.ScriptKind.TSX;
  if (filePath.endsWith(".jsx")) return ts.ScriptKind.JSX;
  if (/\.[cm]?js$/.test(filePath)) return ts.ScriptKind.JS;
  return ts.ScriptKind.TS;
}

function stringLiteralValue(node) {
  if (!node) return null;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
    return node.text;
  return null;
}

function isTypeOnlyImport(node) {
  const clause = node.importClause;
  if (!clause) return false;
  if (clause.isTypeOnly) return true;
  if (
    !clause.name &&
    clause.namedBindings &&
    ts.isNamedImports(clause.namedBindings) &&
    clause.namedBindings.elements.length > 0
  ) {
    return clause.namedBindings.elements.every((el) => el.isTypeOnly);
  }
  return false;
}

function isTypeOnlyExport(node) {
  if (node.isTypeOnly) return true;
  if (
    node.exportClause &&
    ts.isNamedExports(node.exportClause) &&
    node.exportClause.elements.length > 0
  ) {
    return node.exportClause.elements.every((el) => el.isTypeOnly);
  }
  return false;
}

export function extractDependencies(filePath, content) {
  const sourceFile = ts.createSourceFile(
    filePath,
    content,
    ts.ScriptTarget.Latest,
    true,
    scriptKindFor(filePath),
  );
  const deps = [];

  function pushDep(node, specifier, syntax, mode) {
    const { line } = sourceFile.getLineAndCharacterOfPosition(
      node.getStart(sourceFile),
    );
    deps.push({ specifier, syntax, mode, line: line + 1 });
  }

  function visit(node) {
    if (ts.isImportDeclaration(node)) {
      const specifier = stringLiteralValue(node.moduleSpecifier);
      if (specifier) {
        pushDep(
          node,
          specifier,
          "import",
          isTypeOnlyImport(node) ? "type" : "runtime",
        );
      }
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      const specifier = stringLiteralValue(node.moduleSpecifier);
      if (specifier) {
        pushDep(
          node,
          specifier,
          "reexport",
          isTypeOnlyExport(node) ? "type" : "runtime",
        );
      }
    } else if (
      ts.isImportEqualsDeclaration(node) &&
      ts.isExternalModuleReference(node.moduleReference)
    ) {
      const specifier = stringLiteralValue(node.moduleReference.expression);
      if (specifier) {
        pushDep(
          node,
          specifier,
          "require",
          node.isTypeOnly ? "type" : "runtime",
        );
      }
    } else if (ts.isCallExpression(node)) {
      const specifier = stringLiteralValue(node.arguments[0]);
      if (specifier && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        pushDep(node, specifier, "dynamic-import", "runtime");
      } else if (
        specifier &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === "require"
      ) {
        pushDep(node, specifier, "require", "runtime");
      }
    } else if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument)
    ) {
      const specifier = stringLiteralValue(node.argument.literal);
      if (specifier) pushDep(node, specifier, "import-type", "type");
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return deps;
}

export function resolveModule(fromFile, specifier, knownFiles) {
  let base;
  if (specifier.startsWith("@/")) {
    base = `src/${specifier.slice(2)}`;
  } else if (specifier.startsWith(".")) {
    base = path.posix.normalize(
      path.posix.join(path.posix.dirname(toPosix(fromFile)), specifier),
    );
  } else {
    return { kind: "external", specifier };
  }

  for (const ext of RESOLVE_EXTENSIONS) {
    const candidate = `${base}${ext}`;
    if (knownFiles.has(candidate)) {
      return { kind: "internal", path: candidate };
    }
  }
  return { kind: "internal", path: base };
}

function classifyPath(filePath) {
  if (filePath.startsWith("src/app/")) return { layer: "app" };
  if (filePath.startsWith("src/components/ui/"))
    return { layer: "components-ui" };
  if (filePath.startsWith("src/components/")) {
    const group = filePath.split("/")[2] ?? "";
    return { layer: "components-shared", group };
  }
  if (filePath.startsWith("src/lib/env/")) return { layer: "lib", env: true };
  if (filePath.startsWith("src/lib/")) return { layer: "lib", env: false };
  if (filePath.startsWith("src/server/")) return { layer: "server" };
  if (filePath.startsWith("src/mocks/")) return { layer: "mocks" };
  if (filePath.startsWith("src/features/")) {
    const feature = filePath.split("/")[2] ?? "";
    return { layer: "feature", feature };
  }
  return { layer: "other" };
}

function isUiExternalPackage(specifier) {
  return (
    UI_PACKAGES.has(specifier) ||
    specifier === "next" ||
    specifier.startsWith("next/")
  );
}

function matchesException(fromFile, toPath, mode, exceptions) {
  return exceptions.find(
    (item) =>
      item.from === fromFile &&
      (item.to === toPath || item.to.replace(CODE_EXTENSIONS, "") === toPath) &&
      (item.mode === mode || item.mode === "any"),
  );
}

function checkExternalDependency(fromFile, fromInfo, dep) {
  if (
    fromInfo.layer === "feature" &&
    fromInfo.feature === "catalog" &&
    isUiExternalPackage(dep.specifier)
  ) {
    return {
      rule: "catalog-no-ui",
      file: fromFile,
      line: dep.line,
      mode: dep.mode,
      syntax: dep.syntax,
      target: dep.specifier,
      message: `src/features/catalog/ não pode depender de pacote de apresentação (${dep.specifier}).`,
    };
  }

  if (
    (fromInfo.layer === "components-ui" ||
      fromInfo.layer === "components-shared") &&
    dep.specifier === "server-only"
  ) {
    return {
      rule: "components-no-server",
      file: fromFile,
      line: dep.line,
      mode: dep.mode,
      syntax: dep.syntax,
      target: dep.specifier,
      message: `Componentes compartilhados não podem importar ${dep.specifier}.`,
    };
  }

  if (fromInfo.layer === "server" && UI_PACKAGES.has(dep.specifier)) {
    return {
      rule: "server-no-ui",
      file: fromFile,
      line: dep.line,
      mode: dep.mode,
      syntax: dep.syntax,
      target: dep.specifier,
      message: `src/server/ não pode depender de pacote de UI (${dep.specifier}).`,
    };
  }

  return null;
}

function checkInternalDependency(fromFile, fromInfo, toPath, dep, exceptions) {
  const toInfo = classifyPath(toPath);
  const base = {
    file: fromFile,
    line: dep.line,
    mode: dep.mode,
    syntax: dep.syntax,
    target: toPath,
  };

  if (
    toInfo.layer === "mocks" &&
    fromInfo.layer !== "mocks" &&
    !ALLOWED_MOCK_ADAPTERS.has(fromFile)
  ) {
    return {
      ...base,
      rule: "no-mocks-in-production",
      message: `Código de produção fora de adaptadores autorizados não pode importar ${toPath}.`,
    };
  }

  if (
    fromInfo.layer === "lib" &&
    toInfo.layer !== "lib" &&
    toInfo.layer !== "other"
  ) {
    return {
      ...base,
      rule: "lib-no-upward-dependency",
      message: `src/lib/ não pode depender de ${toPath}.`,
    };
  }

  if (fromInfo.layer === "components-ui") {
    const forbidden =
      toInfo.layer === "app" ||
      toInfo.layer === "feature" ||
      toInfo.layer === "server" ||
      toInfo.layer === "mocks" ||
      (toInfo.layer === "lib" && toInfo.env);
    if (forbidden) {
      return {
        ...base,
        rule: "ui-boundary",
        message: `src/components/ui/ não pode depender de ${toPath}.`,
      };
    }
  }

  if (fromInfo.layer === "components-shared") {
    const forbidden =
      toInfo.layer === "app" ||
      toInfo.layer === "server" ||
      toInfo.layer === "mocks" ||
      (toInfo.layer === "lib" && toInfo.env);
    if (forbidden) {
      return {
        ...base,
        rule: "shared-component-boundary",
        message: `src/components/${fromInfo.group}/ não pode depender de ${toPath}.`,
      };
    }
    if (toInfo.layer === "feature") {
      const allowedTypeContract =
        fromInfo.group === "games" &&
        dep.mode === "type" &&
        toPath.startsWith("src/features/catalog/");
      if (!allowedTypeContract) {
        return {
          ...base,
          rule: "shared-component-feature-boundary",
          message:
            dep.mode === "runtime"
              ? `src/components/${fromInfo.group}/ não pode importar código em execução de feature (${toPath}).`
              : `src/components/${fromInfo.group}/ só pode importar tipos do catálogo, não de ${toPath}.`,
        };
      }
    }
  }

  if (fromInfo.layer === "server") {
    if (
      toInfo.layer === "app" ||
      toInfo.layer === "components-ui" ||
      toInfo.layer === "components-shared"
    ) {
      return {
        ...base,
        rule: "server-no-ui",
        message: `src/server/ não pode depender de ${toPath}.`,
      };
    }
    if (
      toInfo.layer === "feature" &&
      dep.mode === "runtime" &&
      UI_FEATURES.has(toInfo.feature)
    ) {
      return {
        ...base,
        rule: "server-no-ui-feature-runtime",
        message: `src/server/ não pode importar runtime da feature de interface ${toInfo.feature} (${toPath}); use importação apenas de tipo quando necessário.`,
      };
    }
  }

  if (
    fromInfo.layer === "mocks" &&
    toInfo.layer === "feature" &&
    dep.mode === "runtime" &&
    UI_FEATURES.has(toInfo.feature)
  ) {
    return {
      ...base,
      rule: "mocks-no-ui-feature-runtime",
      message: `src/mocks/ não pode importar runtime da feature de interface ${toInfo.feature} (${toPath}); use importação apenas de tipo.`,
    };
  }

  if (fromInfo.layer === "feature") {
    if (toInfo.layer === "app") {
      return {
        ...base,
        rule: "feature-no-app-import",
        message: `Feature ${fromInfo.feature} não pode importar de src/app/ (${toPath}).`,
      };
    }

    if (fromInfo.feature === "catalog") {
      const forbidden =
        toInfo.layer === "components-ui" ||
        toInfo.layer === "components-shared" ||
        toInfo.layer === "server" ||
        (toInfo.layer === "feature" && toInfo.feature !== "catalog");
      if (forbidden) {
        return {
          ...base,
          rule: "catalog-pure-domain",
          message: `src/features/catalog/ deve permanecer independente de apresentação, servidor e outras features (${toPath}).`,
        };
      }
    }

    if (toInfo.layer === "feature" && toInfo.feature !== fromInfo.feature) {
      const allowed = ALLOWED_FEATURE_DEPENDENCIES[fromInfo.feature];
      if (!allowed || !allowed.has(toInfo.feature)) {
        const exception = matchesException(
          fromFile,
          toPath,
          dep.mode,
          exceptions,
        );
        if (!exception) {
          return {
            ...base,
            rule: "cross-feature-boundary",
            message: `Dependência ${dep.mode} não autorizada entre features: ${fromInfo.feature} -> ${toInfo.feature} (${toPath}).`,
          };
        }
      }
    }
  }

  return null;
}

function findCyclesInGraph(adjacency) {
  const state = new Map();
  const cycles = [];
  const seenKeys = new Set();

  function dfs(node, stack) {
    state.set(node, 1);
    const nextNodes = adjacency.get(node);
    if (nextNodes) {
      for (const next of [...nextNodes].sort()) {
        const nextState = state.get(next) ?? 0;
        if (nextState === 1) {
          const cycle = [...stack.slice(stack.indexOf(next)), next];
          const canonical = cycle.slice(0, -1).sort().join("|");
          if (!seenKeys.has(canonical)) {
            seenKeys.add(canonical);
            cycles.push(cycle);
          }
        } else if (nextState === 0) {
          dfs(next, [...stack, next]);
        }
      }
    }
    state.set(node, 2);
  }

  for (const node of [...adjacency.keys()].sort()) {
    if ((state.get(node) ?? 0) === 0) dfs(node, [node]);
  }
  return cycles;
}

function addEdge(map, from, to) {
  let set = map.get(from);
  if (!set) {
    set = new Set();
    map.set(from, set);
  }
  set.add(to);
}

export function analyzeArchitecture(filesMap, options = {}) {
  const { exceptions = TEMPORARY_EXCEPTIONS, checkStaleExceptions = false } =
    options;
  const knownFiles = new Set([...filesMap.keys()].map(toPosix));
  const violations = [];
  const usedExceptions = new Set();

  const fileRuntimeGraph = new Map();
  const fileAllGraph = new Map();
  const featureRuntimeGraph = new Map();
  const featureAllGraph = new Map();

  for (const [rawPath, content] of filesMap.entries()) {
    const filePath = toPosix(rawPath);
    if (!filePath.startsWith("src/") || TEST_FILE.test(filePath)) continue;
    const fromInfo = classifyPath(filePath);
    const deps = extractDependencies(filePath, content);

    for (const dep of deps) {
      const resolved = resolveModule(filePath, dep.specifier, knownFiles);
      if (resolved.kind === "external") {
        const issue = checkExternalDependency(filePath, fromInfo, dep);
        if (issue) violations.push(issue);
        continue;
      }

      const toPath = resolved.path;
      const matched = matchesException(filePath, toPath, dep.mode, exceptions);
      if (matched) usedExceptions.add(matched);

      const issue = checkInternalDependency(
        filePath,
        fromInfo,
        toPath,
        dep,
        exceptions,
      );
      if (issue) violations.push(issue);

      if (knownFiles.has(toPath)) {
        addEdge(fileAllGraph, filePath, toPath);
        if (dep.mode === "runtime") addEdge(fileRuntimeGraph, filePath, toPath);
      }

      const toInfo = classifyPath(toPath);
      if (
        fromInfo.layer === "feature" &&
        toInfo.layer === "feature" &&
        fromInfo.feature !== toInfo.feature
      ) {
        addEdge(featureAllGraph, fromInfo.feature, toInfo.feature);
        if (dep.mode === "runtime") {
          addEdge(featureRuntimeGraph, fromInfo.feature, toInfo.feature);
        }
      }
    }
  }

  const runtimeFileCycles = findCyclesInGraph(fileRuntimeGraph);
  const runtimeFileKeys = new Set(
    runtimeFileCycles.map((c) => c.slice(0, -1).sort().join("|")),
  );
  for (const cycle of runtimeFileCycles) {
    violations.push({
      rule: "runtime-file-cycle",
      file: cycle[0],
      line: 1,
      mode: "runtime",
      syntax: "cycle",
      target: cycle.join(" -> "),
      message: `Ciclo de execução entre arquivos: ${cycle.join(" -> ")}.`,
    });
  }

  for (const cycle of findCyclesInGraph(fileAllGraph)) {
    const key = cycle.slice(0, -1).sort().join("|");
    if (runtimeFileKeys.has(key)) continue;
    violations.push({
      rule: "type-file-cycle",
      file: cycle[0],
      line: 1,
      mode: "type",
      syntax: "cycle",
      target: cycle.join(" -> "),
      message: `Ciclo de tipos entre arquivos: ${cycle.join(" -> ")}.`,
    });
  }

  const runtimeFeatureCycles = findCyclesInGraph(featureRuntimeGraph);
  const runtimeFeatureKeys = new Set(
    runtimeFeatureCycles.map((c) => c.slice(0, -1).sort().join("|")),
  );
  for (const cycle of runtimeFeatureCycles) {
    violations.push({
      rule: "runtime-feature-cycle",
      file: `src/features/${cycle[0]}`,
      line: 1,
      mode: "runtime",
      syntax: "cycle",
      target: cycle.join(" -> "),
      message: `Ciclo de execução entre features: ${cycle.join(" -> ")}.`,
    });
  }

  for (const cycle of findCyclesInGraph(featureAllGraph)) {
    const key = cycle.slice(0, -1).sort().join("|");
    if (runtimeFeatureKeys.has(key)) continue;
    violations.push({
      rule: "type-feature-cycle",
      file: `src/features/${cycle[0]}`,
      line: 1,
      mode: "type",
      syntax: "cycle",
      target: cycle.join(" -> "),
      message: `Ciclo de tipos entre features: ${cycle.join(" -> ")}.`,
    });
  }

  if (checkStaleExceptions) {
    for (const exception of exceptions) {
      if (!usedExceptions.has(exception)) {
        violations.push({
          rule: "stale-exception",
          file: exception.from,
          line: 1,
          mode: exception.mode,
          syntax: "exception",
          target: exception.to,
          message: `Exceção arquitetural obsoleta pode ser removida: ${exception.from} -> ${exception.to}.`,
        });
      }
    }
  }

  return { violations };
}

function walkSourceFiles(dir, rootDir, out = new Map()) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkSourceFiles(fullPath, rootDir, out);
    } else if (entry.isFile() && CODE_EXTENSIONS.test(entry.name)) {
      const rel = toPosix(path.relative(rootDir, fullPath));
      if (!TEST_FILE.test(rel)) {
        out.set(rel, readFileSync(fullPath, "utf8"));
      }
    }
  }
  return out;
}

export function checkProjectArchitecture(rootDir = process.cwd()) {
  const filesMap = walkSourceFiles(path.join(rootDir, "src"), rootDir);
  return analyzeArchitecture(filesMap, { checkStaleExceptions: true });
}

function main() {
  const { violations } = checkProjectArchitecture();
  if (violations.length > 0) {
    for (const issue of violations) {
      console.error(
        `[${issue.rule}] ${issue.file}:${issue.line} (${issue.syntax}/${issue.mode}) — ${issue.message}`,
      );
    }
    process.exit(1);
  }
  console.log(
    "Limites arquiteturais verificados: camadas, dependências entre features, tipos vs. execução e ausência de ciclos.",
  );
}

const isEntrypoint =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) main();

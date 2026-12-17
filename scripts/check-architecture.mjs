import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const CODE_EXTENSIONS = /\.[cm]?[jt]sx?$/;
const DECLARATION_FILE = /\.d\.[cm]?ts$/;
const TEST_FILE = /\.(test|spec|e2e)\.[cm]?[jt]sx?$/;
const PURE_CONTRACT = /(?:^|\/)(?:[\w-]+-)?(?:schemas|scenarios)\.ts$/;
const MODULE_EXTENSIONS = [
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
];
const FALLBACK_SUFFIXES = [
  "",
  ...MODULE_EXTENSIONS,
  ...MODULE_EXTENSIONS.map((extension) => `/index${extension}`),
];
const CATALOG_UI_PACKAGES = ["react", "react-dom", "lucide-react", "next"];
const CONTRACT_RESTRICTED_PACKAGES = [
  ...CATALOG_UI_PACKAGES,
  "client-only",
  "server-only",
];
const SERVER_UI_PACKAGES = ["react", "react-dom", "lucide-react"];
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
const ALLOWED_MOCK_ADAPTERS = new Set([
  "src/server/catalog/development-source.ts",
  "src/features/radar/dal.ts",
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

export const TEMPORARY_EXCEPTIONS = [
  {
    from: "src/features/radar/radar-demo-link.tsx",
    to: "src/features/showcase/filters.ts",
    mode: "runtime",
    reason: "Temporário de demonstração até /busca ficar disponível em M04.",
  },
];

const RESOLVER_OPTIONS = {
  baseUrl: ".",
  paths: { "@/*": ["./src/*"] },
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  allowImportingTsExtensions: true,
  allowJs: true,
  resolveJsonModule: true,
};

const toPosix = (filePath) =>
  filePath.replaceAll("\\", "/").replace(/^\.\//, "");
const matchesPackage = (specifier, packages) =>
  packages.some(
    (name) => specifier === name || specifier.startsWith(`${name}/`),
  );

function scriptKindFor(filePath) {
  if (filePath.endsWith(".tsx")) return ts.ScriptKind.TSX;
  if (filePath.endsWith(".jsx")) return ts.ScriptKind.JSX;
  return /\.[cm]?js$/.test(filePath) ? ts.ScriptKind.JS : ts.ScriptKind.TS;
}

function stringLiteralValue(node) {
  let current = node;
  while (
    current &&
    (ts.isParenthesizedExpression(current) ||
      ts.isAsExpression(current) ||
      ts.isTypeAssertionExpression(current) ||
      ts.isSatisfiesExpression(current) ||
      ts.isNonNullExpression(current))
  ) {
    current = current.expression;
  }
  if (
    current &&
    (ts.isStringLiteral(current) || ts.isNoSubstitutionTemplateLiteral(current))
  )
    return current.text;
  return null;
}

function allElementsTypeOnly(bindings) {
  return Boolean(
    bindings &&
    bindings.elements.length > 0 &&
    bindings.elements.every((element) => element.isTypeOnly),
  );
}

export function extractDependencies(filePath, content) {
  const sourceFile = ts.createSourceFile(
    filePath,
    content,
    ts.ScriptTarget.Latest,
    true,
    scriptKindFor(filePath),
  );
  const dependencies = [];
  const isDeclaration = DECLARATION_FILE.test(filePath);
  const add = (node, specifier, syntax, mode) => {
    if (!specifier) return;
    const { line } = sourceFile.getLineAndCharacterOfPosition(
      node.getStart(sourceFile),
    );
    dependencies.push({
      specifier,
      syntax,
      mode: isDeclaration ? "type" : mode,
      line: line + 1,
    });
  };

  function visit(node) {
    if (ts.isImportDeclaration(node)) {
      const clause = node.importClause;
      const typeOnly = Boolean(
        clause &&
        (clause.isTypeOnly ||
          (!clause.name &&
            ts.isNamedImports(clause.namedBindings ?? {}) &&
            allElementsTypeOnly(clause.namedBindings))),
      );
      add(
        node,
        stringLiteralValue(node.moduleSpecifier),
        "import",
        typeOnly ? "type" : "runtime",
      );
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      const typeOnly = Boolean(
        node.isTypeOnly ||
        (node.exportClause &&
          ts.isNamedExports(node.exportClause) &&
          allElementsTypeOnly(node.exportClause)),
      );
      add(
        node,
        stringLiteralValue(node.moduleSpecifier),
        "reexport",
        typeOnly ? "type" : "runtime",
      );
    } else if (
      ts.isImportEqualsDeclaration(node) &&
      ts.isExternalModuleReference(node.moduleReference)
    ) {
      add(
        node,
        stringLiteralValue(node.moduleReference.expression),
        "require",
        node.isTypeOnly ? "type" : "runtime",
      );
    } else if (ts.isCallExpression(node)) {
      const specifier = stringLiteralValue(node.arguments[0]);
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword)
        add(node, specifier, "dynamic-import", "runtime");
      else if (
        ts.isIdentifier(node.expression) &&
        node.expression.text === "require"
      )
        add(node, specifier, "require", "runtime");
    } else if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument)
    ) {
      add(
        node,
        stringLiteralValue(node.argument.literal),
        "import-type",
        "type",
      );
    }
    ts.forEachChild(node, visit);
  }

  for (const statement of sourceFile.statements) {
    if (
      !ts.isExpressionStatement(statement) ||
      !ts.isStringLiteral(statement.expression)
    )
      break;
    const directive = statement.expression.text;
    if (directive === "use client" || directive === "use server")
      add(statement, directive, "directive", "runtime");
  }
  visit(sourceFile);
  return dependencies;
}

const createHosts = (knownFiles) => ({
  type: {
    fileExists: (name) => knownFiles.has(toPosix(name)),
    readFile: () => "",
  },
  runtime: {
    fileExists: (name) => {
      const normalized = toPosix(name);
      return !DECLARATION_FILE.test(normalized) && knownFiles.has(normalized);
    },
    readFile: () => "",
  },
});

export function resolveModule(
  fromFile,
  specifier,
  knownFiles,
  mode = "runtime",
  hosts = createHosts(knownFiles),
) {
  if (!specifier.startsWith("@/") && !specifier.startsWith("."))
    return { kind: "external", specifier };

  const normalizedSpecifier = specifier.startsWith("@/")
    ? `@/${path.posix.normalize(specifier.slice(2))}`
    : specifier;
  const host = mode === "type" ? hosts.type : hosts.runtime;
  const { resolvedModule } = ts.resolveModuleName(
    normalizedSpecifier,
    toPosix(fromFile),
    RESOLVER_OPTIONS,
    host,
  );
  if (resolvedModule)
    return { kind: "internal", path: toPosix(resolvedModule.resolvedFileName) };

  const fallbackBase = toPosix(
    specifier.startsWith("@/")
      ? path.posix.normalize(`src/${specifier.slice(2)}`)
      : path.posix.normalize(
          path.posix.join(path.posix.dirname(toPosix(fromFile)), specifier),
        ),
  );
  for (const suffix of FALLBACK_SUFFIXES) {
    const candidate = `${fallbackBase}${suffix}`;
    if (
      knownFiles.has(candidate) &&
      (mode === "type" || !DECLARATION_FILE.test(candidate))
    )
      return { kind: "internal", path: candidate };
  }
  return { kind: "internal", path: fallbackBase };
}

function classifyPath(filePath) {
  if (filePath.startsWith("src/app/")) return { layer: "app" };
  if (filePath.startsWith("src/components/ui/"))
    return { layer: "components-ui" };
  if (filePath.startsWith("src/components/"))
    return { layer: "components-shared", group: filePath.split("/")[2] ?? "" };
  if (filePath.startsWith("src/lib/"))
    return { layer: "lib", env: filePath.startsWith("src/lib/env/") };
  if (filePath.startsWith("src/server/")) return { layer: "server" };
  if (filePath.startsWith("src/mocks/")) return { layer: "mocks" };
  if (filePath.startsWith("src/features/"))
    return { layer: "feature", feature: filePath.split("/")[2] ?? "" };
  return { layer: "other" };
}

function matchesException(from, to, mode, exceptions) {
  return exceptions.find(
    (item) =>
      item.from === from &&
      (item.to === to || item.to.replace(CODE_EXTENSIONS, "") === to) &&
      (item.mode === mode || item.mode === "any"),
  );
}

function checkExternal(fromInfo, dependency) {
  if (
    fromInfo.layer === "feature" &&
    fromInfo.feature === "catalog" &&
    matchesPackage(dependency.specifier, CATALOG_UI_PACKAGES)
  )
    return [
      "catalog-no-ui",
      `src/features/catalog/ não pode depender de pacote de apresentação (${dependency.specifier}).`,
    ];
  if (
    (fromInfo.layer === "components-ui" ||
      fromInfo.layer === "components-shared") &&
    dependency.specifier === "server-only"
  )
    return [
      "components-no-server",
      `Componentes compartilhados não podem importar ${dependency.specifier}.`,
    ];
  if (
    fromInfo.layer === "server" &&
    matchesPackage(dependency.specifier, SERVER_UI_PACKAGES)
  )
    return [
      "server-no-ui",
      `src/server/ não pode depender de pacote de UI (${dependency.specifier}).`,
    ];
  return null;
}

function checkComponent(fromInfo, toPath, toInfo, dependency) {
  const isPrivate =
    toInfo.layer === "app" ||
    toInfo.layer === "server" ||
    toInfo.layer === "mocks" ||
    (toInfo.layer === "lib" && toInfo.env);
  if (fromInfo.layer === "components-ui")
    return isPrivate || toInfo.layer === "feature"
      ? ["ui-boundary", `src/components/ui/ não pode depender de ${toPath}.`]
      : null;
  if (isPrivate)
    return [
      "shared-component-boundary",
      `src/components/${fromInfo.group}/ não pode depender de ${toPath}.`,
    ];
  if (toInfo.layer !== "feature") return null;
  const allowedType =
    fromInfo.group === "games" &&
    dependency.mode === "type" &&
    toPath.startsWith("src/features/catalog/");
  if (allowedType) return null;
  return [
    "shared-component-feature-boundary",
    dependency.mode === "runtime"
      ? `src/components/${fromInfo.group}/ não pode importar código em execução de feature (${toPath}).`
      : `src/components/${fromInfo.group}/ só pode importar tipos do catálogo, não de ${toPath}.`,
  ];
}

function isBlockedContractTarget(toPath) {
  const toInfo = classifyPath(toPath);
  const blockedLayer =
    ["app", "components-ui", "components-shared", "server"].includes(
      toInfo.layer,
    ) ||
    (toInfo.layer === "lib" && toInfo.env);
  return blockedLayer || /\.[jt]sx$/.test(toPath);
}

function contractPaths(files, graph) {
  const paths = new Map();
  for (const file of files) {
    if (PURE_CONTRACT.test(file) || file.startsWith("src/features/catalog/"))
      paths.set(file, file);
  }
  // A iteração de Map inclui as novas entradas. Visite cada módulo uma única vez.
  for (const [file, chain] of paths) {
    for (const target of graph.get(file) ?? []) {
      if (!paths.has(target) && !isBlockedContractTarget(target))
        paths.set(target, `${chain} -> ${target}`);
    }
  }
  return paths;
}

function checkInternal(fromFile, fromInfo, toPath, dependency, exceptions) {
  const toInfo = classifyPath(toPath);
  if (
    toInfo.layer === "mocks" &&
    fromInfo.layer !== "mocks" &&
    !ALLOWED_MOCK_ADAPTERS.has(fromFile)
  )
    return [
      "no-mocks-in-production",
      `Código de produção fora de adaptadores autorizados não pode importar ${toPath}.`,
    ];
  if (
    fromInfo.layer === "lib" &&
    toInfo.layer !== "lib" &&
    toInfo.layer !== "other"
  )
    return [
      "lib-no-upward-dependency",
      `src/lib/ não pode depender de ${toPath}.`,
    ];
  if (
    fromInfo.layer === "components-ui" ||
    fromInfo.layer === "components-shared"
  )
    return checkComponent(fromInfo, toPath, toInfo, dependency);
  if (fromInfo.layer === "server" || fromInfo.layer === "mocks") {
    if (
      fromInfo.layer === "server" &&
      ["app", "components-ui", "components-shared"].includes(toInfo.layer)
    )
      return ["server-no-ui", `src/server/ não pode depender de ${toPath}.`];
    if (
      toInfo.layer === "feature" &&
      dependency.mode === "runtime" &&
      UI_FEATURES.has(toInfo.feature) &&
      !PURE_CONTRACT.test(toPath)
    )
      return [
        `${fromInfo.layer}-no-ui-feature-runtime`,
        `src/${fromInfo.layer}/ não pode importar runtime de interface da feature ${toInfo.feature} (${toPath}); use tipos ou schemas puros.`,
      ];
    return null;
  }
  if (fromInfo.layer !== "feature") return null;
  if (toInfo.layer === "app")
    return [
      "feature-no-app-import",
      `Feature ${fromInfo.feature} não pode importar de src/app/ (${toPath}).`,
    ];
  if (
    fromInfo.feature === "catalog" &&
    (["components-ui", "components-shared", "server"].includes(toInfo.layer) ||
      (toInfo.layer === "feature" && toInfo.feature !== "catalog"))
  )
    return [
      "catalog-pure-domain",
      `src/features/catalog/ deve permanecer independente de apresentação, servidor e outras features (${toPath}).`,
    ];
  if (toInfo.layer === "feature" && toInfo.feature !== fromInfo.feature) {
    const allowed = ALLOWED_FEATURE_DEPENDENCIES[fromInfo.feature];
    if (
      (!allowed || !allowed.has(toInfo.feature)) &&
      !matchesException(fromFile, toPath, dependency.mode, exceptions)
    )
      return [
        "cross-feature-boundary",
        `Dependência ${dependency.mode} não autorizada entre features: ${fromInfo.feature} -> ${toInfo.feature} (${toPath}).`,
      ];
  }
  return null;
}

function cycleKey(cycle) {
  return cycle.slice(0, -1).sort().join("|");
}

function findCycles(adjacency) {
  const visitState = new Map();
  const cycles = [];
  const seen = new Set();
  const visit = (node, stack) => {
    visitState.set(node, 1);
    for (const next of [...(adjacency.get(node) ?? [])].sort()) {
      const nextState = visitState.get(next) ?? 0;
      if (nextState === 1) {
        const cycle = [...stack.slice(stack.indexOf(next)), next];
        const key = cycleKey(cycle);
        if (!seen.has(key)) {
          seen.add(key);
          cycles.push(cycle);
        }
      } else if (nextState === 0) visit(next, [...stack, next]);
    }
    visitState.set(node, 2);
  };
  for (const node of [...adjacency.keys()].sort())
    if (!visitState.get(node)) visit(node, [node]);
  return cycles;
}

function collectCycleViolations(runtimeGraph, allGraph, scope) {
  const label = scope === "file" ? "arquivos" : "features";
  const fileOf = (node) => (scope === "file" ? node : `src/features/${node}`);
  const runtimeCycles = findCycles(runtimeGraph);
  const runtimeKeys = new Set(runtimeCycles.map(cycleKey));
  const toViolation = (mode, cycle) => ({
    rule: `${mode}-${scope}-cycle`,
    file: fileOf(cycle[0]),
    line: 1,
    mode,
    syntax: "cycle",
    target: cycle.join(" -> "),
    message: `Ciclo de ${mode === "runtime" ? "execução" : "tipos"} entre ${label}: ${cycle.join(" -> ")}.`,
  });
  return [
    ...runtimeCycles.map((cycle) => toViolation("runtime", cycle)),
    ...findCycles(allGraph)
      .filter((cycle) => !runtimeKeys.has(cycleKey(cycle)))
      .map((cycle) => toViolation("type", cycle)),
  ];
}

const addEdge = (map, from, to) => {
  const set = map.get(from) ?? new Set();
  set.add(to);
  map.set(from, set);
};

export function analyzeArchitecture(filesMap, options = {}) {
  const { exceptions = TEMPORARY_EXCEPTIONS, checkStaleExceptions = false } =
    options;
  const knownFiles = new Set([...filesMap.keys()].map(toPosix));
  const hosts = createHosts(knownFiles);
  const violations = [];
  const restrictedImports = [];
  const usedExceptions = new Set();
  const graphs = {
    fileRuntime: new Map(),
    fileAll: new Map(),
    featureRuntime: new Map(),
    featureAll: new Map(),
  };
  const recordViolation = (hit, file, dependency, target) => {
    if (!hit) return;
    violations.push({
      rule: hit[0],
      file,
      line: dependency.line,
      mode: dependency.mode,
      syntax: dependency.syntax,
      target,
      message: hit[1],
    });
  };

  for (const [rawPath, content] of filesMap.entries()) {
    const file = toPosix(rawPath);
    if (!file.startsWith("src/") || TEST_FILE.test(file)) continue;
    const fromInfo = classifyPath(file);
    for (const dependency of extractDependencies(file, content)) {
      const resolved = resolveModule(
        file,
        dependency.specifier,
        knownFiles,
        dependency.mode,
        hosts,
      );
      if (resolved.kind === "external") {
        const target = dependency.specifier;
        const hit = checkExternal(fromInfo, dependency);
        if (
          !hit &&
          (dependency.syntax === "directive" ||
            matchesPackage(target, CONTRACT_RESTRICTED_PACKAGES))
        )
          restrictedImports.push({ file, dependency, target });
        recordViolation(hit, file, dependency, target);
        continue;
      }
      const target = resolved.path;
      const exception = matchesException(
        file,
        target,
        dependency.mode,
        exceptions,
      );
      if (exception) usedExceptions.add(exception);
      const hit = checkInternal(file, fromInfo, target, dependency, exceptions);
      if (!hit && isBlockedContractTarget(target))
        restrictedImports.push({ file, dependency, target });
      recordViolation(hit, file, dependency, target);
      if (knownFiles.has(target)) {
        addEdge(graphs.fileAll, file, target);
        if (dependency.mode === "runtime")
          addEdge(graphs.fileRuntime, file, target);
      }
      const toInfo = classifyPath(target);
      if (
        fromInfo.layer === "feature" &&
        toInfo.layer === "feature" &&
        fromInfo.feature !== toInfo.feature
      ) {
        addEdge(graphs.featureAll, fromInfo.feature, toInfo.feature);
        if (dependency.mode === "runtime")
          addEdge(graphs.featureRuntime, fromInfo.feature, toInfo.feature);
      }
    }
  }

  const paths = contractPaths(knownFiles, graphs.fileAll);
  for (const { file, dependency, target } of restrictedImports) {
    const chain = paths.get(file);
    if (chain)
      recordViolation(
        [
          "contract-no-ui",
          `Contrato puro depende de interface ou infraestrutura: ${chain} -> ${target}.`,
        ],
        file,
        dependency,
        target,
      );
  }
  violations.push(
    ...collectCycleViolations(graphs.fileRuntime, graphs.fileAll, "file"),
    ...collectCycleViolations(
      graphs.featureRuntime,
      graphs.featureAll,
      "feature",
    ),
  );
  if (checkStaleExceptions) {
    for (const exception of exceptions) {
      if (!usedExceptions.has(exception))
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
  return { violations };
}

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

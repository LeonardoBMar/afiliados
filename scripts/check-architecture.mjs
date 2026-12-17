import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const CODE_EXT = /\.[cm]?[jt]sx?$/;
const DECLARATION_FILE = /\.d\.[cm]?ts$/;
const TEST_FILE = /\.(test|spec|e2e)\.[cm]?[jt]sx?$/;
const PURE_CONTRACT = /(?:^|\/)(?:[\w-]+-)?(?:schemas|scenarios)\.ts$/;
const MODULE_EXTS = [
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
  ...MODULE_EXTS,
  ...MODULE_EXTS.map((ext) => `/index${ext}`),
];
const CATALOG_UI_PKGS = ["react", "react-dom", "lucide-react", "next"];
const SERVER_UI_PKGS = ["react", "react-dom", "lucide-react"];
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

const toPosix = (p) => p.replaceAll("\\", "/").replace(/^\.\//, "");
const hasPkg = (spec, pkgs) =>
  pkgs.some((pkg) => spec === pkg || spec.startsWith(`${pkg}/`));

function scriptKindFor(filePath) {
  if (filePath.endsWith(".tsx")) return ts.ScriptKind.TSX;
  if (filePath.endsWith(".jsx")) return ts.ScriptKind.JSX;
  return /\.[cm]?js$/.test(filePath) ? ts.ScriptKind.JS : ts.ScriptKind.TS;
}

function stringLiteralValue(node) {
  let cur = node;
  while (
    cur &&
    (ts.isParenthesizedExpression(cur) ||
      ts.isAsExpression(cur) ||
      ts.isTypeAssertionExpression(cur) ||
      ts.isSatisfiesExpression(cur) ||
      ts.isNonNullExpression(cur))
  ) {
    cur = cur.expression;
  }
  if (
    cur &&
    (ts.isStringLiteral(cur) || ts.isNoSubstitutionTemplateLiteral(cur))
  )
    return cur.text;
  return null;
}

function allElementsTypeOnly(bindings) {
  return Boolean(
    bindings &&
    bindings.elements.length > 0 &&
    bindings.elements.every((el) => el.isTypeOnly),
  );
}

export function extractDependencies(filePath, content) {
  const sf = ts.createSourceFile(
    filePath,
    content,
    ts.ScriptTarget.Latest,
    true,
    scriptKindFor(filePath),
  );
  const deps = [];
  const isDeclaration = DECLARATION_FILE.test(filePath);
  const add = (node, specifier, syntax, mode) => {
    if (!specifier) return;
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
    deps.push({
      specifier,
      syntax,
      mode: isDeclaration ? "type" : mode,
      line: line + 1,
    });
  };

  function visit(node) {
    if (ts.isImportDeclaration(node)) {
      const c = node.importClause;
      const typeOnly = Boolean(
        c &&
        (c.isTypeOnly ||
          (!c.name &&
            ts.isNamedImports(c.namedBindings ?? {}) &&
            allElementsTypeOnly(c.namedBindings))),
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
      const spec = stringLiteralValue(node.arguments[0]);
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword)
        add(node, spec, "dynamic-import", "runtime");
      else if (
        ts.isIdentifier(node.expression) &&
        node.expression.text === "require"
      )
        add(node, spec, "require", "runtime");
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

  visit(sf);
  return deps;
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

  const normalizedSpec = specifier.startsWith("@/")
    ? `@/${path.posix.normalize(specifier.slice(2))}`
    : specifier;
  const host = mode === "type" ? hosts.type : hosts.runtime;
  const { resolvedModule } = ts.resolveModuleName(
    normalizedSpec,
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

function classifyPath(p) {
  if (p.startsWith("src/app/")) return { layer: "app" };
  if (p.startsWith("src/components/ui/")) return { layer: "components-ui" };
  if (p.startsWith("src/components/"))
    return { layer: "components-shared", group: p.split("/")[2] ?? "" };
  if (p.startsWith("src/lib/"))
    return { layer: "lib", env: p.startsWith("src/lib/env/") };
  if (p.startsWith("src/server/")) return { layer: "server" };
  if (p.startsWith("src/mocks/")) return { layer: "mocks" };
  if (p.startsWith("src/features/"))
    return { layer: "feature", feature: p.split("/")[2] ?? "" };
  return { layer: "other" };
}

function matchesException(from, to, mode, exceptions) {
  return exceptions.find(
    (item) =>
      item.from === from &&
      (item.to === to || item.to.replace(CODE_EXT, "") === to) &&
      (item.mode === mode || item.mode === "any"),
  );
}

function checkExternal(fromFile, fromInfo, dep) {
  if (
    fromInfo.layer === "feature" &&
    fromInfo.feature === "catalog" &&
    hasPkg(dep.specifier, CATALOG_UI_PKGS)
  )
    return [
      "catalog-no-ui",
      `src/features/catalog/ não pode depender de pacote de apresentação (${dep.specifier}).`,
    ];
  if (PURE_CONTRACT.test(fromFile) && hasPkg(dep.specifier, CATALOG_UI_PKGS))
    return [
      "contract-no-ui",
      `Contrato puro (${fromFile}) não pode depender de pacote de apresentação (${dep.specifier}).`,
    ];
  if (
    (fromInfo.layer === "components-ui" ||
      fromInfo.layer === "components-shared") &&
    dep.specifier === "server-only"
  )
    return [
      "components-no-server",
      `Componentes compartilhados não podem importar ${dep.specifier}.`,
    ];
  if (fromInfo.layer === "server" && hasPkg(dep.specifier, SERVER_UI_PKGS))
    return [
      "server-no-ui",
      `src/server/ não pode depender de pacote de UI (${dep.specifier}).`,
    ];
  return null;
}

function checkComponent(fromInfo, toPath, toInfo, dep) {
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
    dep.mode === "type" &&
    toPath.startsWith("src/features/catalog/");
  if (allowedType) return null;
  return [
    "shared-component-feature-boundary",
    dep.mode === "runtime"
      ? `src/components/${fromInfo.group}/ não pode importar código em execução de feature (${toPath}).`
      : `src/components/${fromInfo.group}/ só pode importar tipos do catálogo, não de ${toPath}.`,
  ];
}

function checkPureContract(fromFile, toPath, toInfo) {
  const blockedLayer =
    ["app", "components-ui", "components-shared", "server"].includes(
      toInfo.layer,
    ) ||
    (toInfo.layer === "lib" && toInfo.env);
  const blockedFeatureFile =
    toInfo.layer === "feature" &&
    UI_FEATURES.has(toInfo.feature) &&
    !PURE_CONTRACT.test(toPath);
  if (blockedLayer || /\.[jt]sx$/.test(toPath) || blockedFeatureFile)
    return [
      "contract-no-ui",
      `Contrato puro (${fromFile}) não pode importar ou reexportar módulos de interface (${toPath}).`,
    ];
  return null;
}

function checkInternal(fromFile, fromInfo, toPath, dep, exceptions) {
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
    return checkComponent(fromInfo, toPath, toInfo, dep);
  if (fromInfo.layer === "server" || fromInfo.layer === "mocks") {
    if (
      fromInfo.layer === "server" &&
      ["app", "components-ui", "components-shared"].includes(toInfo.layer)
    )
      return ["server-no-ui", `src/server/ não pode depender de ${toPath}.`];
    if (
      toInfo.layer === "feature" &&
      dep.mode === "runtime" &&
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
  if (PURE_CONTRACT.test(fromFile)) {
    const contractIssue = checkPureContract(fromFile, toPath, toInfo);
    if (contractIssue) return contractIssue;
  }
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
      !matchesException(fromFile, toPath, dep.mode, exceptions)
    )
      return [
        "cross-feature-boundary",
        `Dependência ${dep.mode} não autorizada entre features: ${fromInfo.feature} -> ${toInfo.feature} (${toPath}).`,
      ];
  }
  return null;
}

function findCycles(adjacency) {
  const state = new Map();
  const cycles = [];
  const seen = new Set();
  const dfs = (node, stack) => {
    state.set(node, 1);
    for (const next of [...(adjacency.get(node) ?? [])].sort()) {
      const s = state.get(next) ?? 0;
      if (s === 1) {
        const cycle = [...stack.slice(stack.indexOf(next)), next];
        const key = cycle.slice(0, -1).sort().join("|");
        if (!seen.has(key)) {
          seen.add(key);
          cycles.push(cycle);
        }
      } else if (s === 0) dfs(next, [...stack, next]);
    }
    state.set(node, 2);
  };
  for (const node of [...adjacency.keys()].sort())
    if (!state.get(node)) dfs(node, [node]);
  return cycles;
}

function collectCycleViolations(runtimeGraph, allGraph, scope) {
  const label = scope === "file" ? "arquivos" : "features";
  const fileOf = (n) => (scope === "file" ? n : `src/features/${n}`);
  const runtimeCycles = findCycles(runtimeGraph);
  const runtimeKeys = new Set(
    runtimeCycles.map((c) => c.slice(0, -1).sort().join("|")),
  );
  const make = (mode, cycle) => ({
    rule: `${mode}-${scope}-cycle`,
    file: fileOf(cycle[0]),
    line: 1,
    mode,
    syntax: "cycle",
    target: cycle.join(" -> "),
    message: `Ciclo de ${mode === "runtime" ? "execução" : "tipos"} entre ${label}: ${cycle.join(" -> ")}.`,
  });
  return [
    ...runtimeCycles.map((c) => make("runtime", c)),
    ...findCycles(allGraph)
      .filter((c) => !runtimeKeys.has(c.slice(0, -1).sort().join("|")))
      .map((c) => make("type", c)),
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
  const used = new Set();
  const g = {
    fileR: new Map(),
    fileA: new Map(),
    featR: new Map(),
    featA: new Map(),
  };

  for (const [rawPath, content] of filesMap.entries()) {
    const file = toPosix(rawPath);
    if (!file.startsWith("src/") || TEST_FILE.test(file)) continue;
    const fromInfo = classifyPath(file);
    for (const dep of extractDependencies(file, content)) {
      const resolved = resolveModule(
        file,
        dep.specifier,
        knownFiles,
        dep.mode,
        hosts,
      );
      if (resolved.kind === "external") {
        const hit = checkExternal(file, fromInfo, dep);
        if (hit)
          violations.push({
            rule: hit[0],
            file,
            line: dep.line,
            mode: dep.mode,
            syntax: dep.syntax,
            target: dep.specifier,
            message: hit[1],
          });
        continue;
      }
      const to = resolved.path;
      const exc = matchesException(file, to, dep.mode, exceptions);
      if (exc) used.add(exc);
      const hit = checkInternal(file, fromInfo, to, dep, exceptions);
      if (hit)
        violations.push({
          rule: hit[0],
          file,
          line: dep.line,
          mode: dep.mode,
          syntax: dep.syntax,
          target: to,
          message: hit[1],
        });
      if (knownFiles.has(to)) {
        addEdge(g.fileA, file, to);
        if (dep.mode === "runtime") addEdge(g.fileR, file, to);
      }
      const toInfo = classifyPath(to);
      if (
        fromInfo.layer === "feature" &&
        toInfo.layer === "feature" &&
        fromInfo.feature !== toInfo.feature
      ) {
        addEdge(g.featA, fromInfo.feature, toInfo.feature);
        if (dep.mode === "runtime")
          addEdge(g.featR, fromInfo.feature, toInfo.feature);
      }
    }
  }

  violations.push(
    ...collectCycleViolations(g.fileR, g.fileA, "file"),
    ...collectCycleViolations(g.featR, g.featA, "feature"),
  );
  if (checkStaleExceptions) {
    for (const e of exceptions) {
      if (!used.has(e))
        violations.push({
          rule: "stale-exception",
          file: e.from,
          line: 1,
          mode: e.mode,
          syntax: "exception",
          target: e.to,
          message: `Exceção arquitetural obsoleta pode ser removida: ${e.from} -> ${e.to}.`,
        });
    }
  }
  return { violations };
}

function walkSourceFiles(dir, rootDir, out = new Map()) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkSourceFiles(full, rootDir, out);
    else if (entry.isFile() && CODE_EXT.test(entry.name)) {
      const rel = toPosix(path.relative(rootDir, full));
      if (!TEST_FILE.test(rel)) out.set(rel, readFileSync(full, "utf8"));
    }
  }
  return out;
}

export function checkProjectArchitecture(rootDir = process.cwd()) {
  return analyzeArchitecture(
    walkSourceFiles(path.join(rootDir, "src"), rootDir),
    {
      checkStaleExceptions: true,
    },
  );
}

function main() {
  const { violations } = checkProjectArchitecture();
  if (violations.length > 0) {
    for (const v of violations)
      console.error(
        `[${v.rule}] ${v.file}:${v.line} (${v.syntax}/${v.mode}) — ${v.message}`,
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

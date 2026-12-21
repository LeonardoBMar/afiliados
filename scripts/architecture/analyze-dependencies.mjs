import {
  CONTRACT_RESTRICTED_PACKAGES,
  TEMPORARY_EXCEPTIONS,
  checkExternal,
  checkInternal,
  classifyPath,
  isBlockedContractTarget,
  matchesException,
  matchesPackage,
} from "./boundary-rules.mjs";
import { collectCycleViolations, contractPaths } from "./detect-cycles.mjs";
import { extractDependencies } from "./extract-dependencies.mjs";
import { createModuleResolver, toPosix } from "./resolve-module.mjs";

export const TEST_FILE = /\.(test|spec|e2e)\.[cm]?[jt]sx?$/;

function addEdge(map, from, to) {
  const set = map.get(from) ?? new Set();
  set.add(to);
  map.set(from, set);
}

function recordViolation(violations, hit, entry) {
  if (!hit) return;
  violations.push({
    rule: hit[0],
    file: entry.file,
    line: entry.dependency.line,
    mode: entry.dependency.mode,
    syntax: entry.dependency.syntax,
    target: entry.target,
    message: hit[1],
  });
}

function createAnalysisState(filesMap, options) {
  const { exceptions = TEMPORARY_EXCEPTIONS, checkStaleExceptions = false } =
    options;
  const knownFiles = new Set([...filesMap.keys()].map(toPosix));
  return {
    exceptions,
    checkStaleExceptions,
    knownFiles,
    resolve: createModuleResolver(knownFiles),
    violations: [],
    restrictedImports: [],
    usedExceptions: new Set(),
    graphs: {
      fileRuntime: new Map(),
      fileAll: new Map(),
      featureRuntime: new Map(),
      featureAll: new Map(),
    },
  };
}

function recordExternalDependency(entry, fromInfo, state) {
  const { dependency, target } = entry;
  const hit = checkExternal(fromInfo, dependency);
  const restricted =
    dependency.syntax === "directive" ||
    matchesPackage(target, CONTRACT_RESTRICTED_PACKAGES);
  if (!hit && restricted) state.restrictedImports.push(entry);
  recordViolation(state.violations, hit, entry);
}

function recordGraphEdges(entry, fromInfo, state) {
  const { file, target, dependency } = entry;
  if (state.knownFiles.has(target)) {
    addEdge(state.graphs.fileAll, file, target);
    if (dependency.mode === "runtime")
      addEdge(state.graphs.fileRuntime, file, target);
  }
  const toInfo = classifyPath(target);
  const isCrossFeature =
    fromInfo.layer === "feature" &&
    toInfo.layer === "feature" &&
    fromInfo.feature !== toInfo.feature;
  if (!isCrossFeature) return;
  addEdge(state.graphs.featureAll, fromInfo.feature, toInfo.feature);
  if (dependency.mode === "runtime")
    addEdge(state.graphs.featureRuntime, fromInfo.feature, toInfo.feature);
}

function recordInternalDependency(entry, fromInfo, state) {
  const { file, dependency, target } = entry;
  const exception = matchesException(
    file,
    target,
    dependency.mode,
    state.exceptions,
  );
  if (exception) state.usedExceptions.add(exception);
  const hit = checkInternal({
    fromFile: file,
    fromInfo,
    toPath: target,
    toInfo: classifyPath(target),
    dependency,
    exceptions: state.exceptions,
  });
  if (!hit && isBlockedContractTarget(target))
    state.restrictedImports.push(entry);
  recordViolation(state.violations, hit, entry);
  recordGraphEdges(entry, fromInfo, state);
}

function analyzeFile(rawPath, content, state) {
  const file = toPosix(rawPath);
  if (!file.startsWith("src/") || TEST_FILE.test(file)) return;
  if (/^src\/features\/catalog\/.*\.[jt]sx$/.test(file)) {
    state.violations.push({
      file,
      line: 1,
      rule: "catalog-no-jsx",
      syntax: "file",
      mode: "runtime",
      target: file,
      message:
        "Mantenha o catálogo sem JSX. Mova a apresentação para componentes compartilhados.",
    });
  }
  const fromInfo = classifyPath(file);
  for (const dependency of extractDependencies(file, content)) {
    const resolved = state.resolve(file, dependency.specifier, dependency.mode);
    if (resolved.kind === "external") {
      recordExternalDependency(
        { file, dependency, target: dependency.specifier },
        fromInfo,
        state,
      );
      continue;
    }
    recordInternalDependency(
      { file, dependency, target: resolved.path },
      fromInfo,
      state,
    );
  }
}

function appendContractViolations(state) {
  const paths = contractPaths(state.knownFiles, state.graphs.fileAll);
  for (const entry of state.restrictedImports) {
    const chain = paths.get(entry.file);
    if (!chain) continue;
    recordViolation(
      state.violations,
      [
        "contract-no-ui",
        `Contrato puro depende de interface ou infraestrutura: ${chain} -> ${entry.target}.`,
      ],
      entry,
    );
  }
}

function appendStaleExceptions(state) {
  if (!state.checkStaleExceptions) return;
  for (const exception of state.exceptions) {
    if (state.usedExceptions.has(exception)) continue;
    state.violations.push({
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

export function analyzeArchitecture(filesMap, options = {}) {
  const state = createAnalysisState(filesMap, options);
  for (const [rawPath, content] of filesMap.entries())
    analyzeFile(rawPath, content, state);

  appendContractViolations(state);
  state.violations.push(
    ...collectCycleViolations(
      state.graphs.fileRuntime,
      state.graphs.fileAll,
      "file",
    ),
    ...collectCycleViolations(
      state.graphs.featureRuntime,
      state.graphs.featureAll,
      "feature",
    ),
  );
  appendStaleExceptions(state);
  return { violations: state.violations };
}

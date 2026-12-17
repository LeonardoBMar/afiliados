import path from "node:path";
import ts from "typescript";
import { DECLARATION_FILE } from "./extract-dependencies.mjs";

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
const RESOLVER_OPTIONS = {
  baseUrl: ".",
  paths: { "@/*": ["./src/*"] },
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  allowImportingTsExtensions: true,
  allowJs: true,
  resolveJsonModule: true,
};

export function toPosix(filePath) {
  return filePath.replaceAll("\\", "/").replace(/^\.\//, "");
}

function createHosts(knownFiles) {
  return {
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
  };
}

function fallbackTarget(fromFile, specifier) {
  const base = specifier.startsWith("@/")
    ? path.posix.normalize(`src/${specifier.slice(2)}`)
    : path.posix.normalize(
        path.posix.join(path.posix.dirname(toPosix(fromFile)), specifier),
      );
  return toPosix(base);
}

function resolveFallback(fallbackBase, knownFiles, mode) {
  for (const suffix of FALLBACK_SUFFIXES) {
    const candidate = `${fallbackBase}${suffix}`;
    const allowed = mode === "type" || !DECLARATION_FILE.test(candidate);
    if (knownFiles.has(candidate) && allowed)
      return { kind: "internal", path: candidate };
  }
  return { kind: "internal", path: fallbackBase };
}

export function createModuleResolver(
  knownFiles,
  hosts = createHosts(knownFiles),
) {
  return function resolve(fromFile, specifier, mode = "runtime") {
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
      return {
        kind: "internal",
        path: toPosix(resolvedModule.resolvedFileName),
      };

    return resolveFallback(
      fallbackTarget(fromFile, specifier),
      knownFiles,
      mode,
    );
  };
}

export function resolveModule(
  fromFile,
  specifier,
  knownFiles,
  ...[mode = "runtime", hosts]
) {
  return createModuleResolver(knownFiles, hosts)(fromFile, specifier, mode);
}

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

export function walkFiles(dir) {
  if (!existsSync(dir)) return [];
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(fullPath));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

function normalizeRelative(filePath, rootDir) {
  return path.relative(rootDir, filePath).replaceAll("\\", "/");
}

function isProtectedServerPath(normalized) {
  return (
    normalized === "src/lib/env/server.ts" ||
    normalized.startsWith("src/server/") ||
    /^src\/features\/.+\/dal(?:\/|\.)/.test(normalized)
  );
}

function hasServerOnlyImport(file, source) {
  const syntax = ts.createSourceFile(file, source, ts.ScriptTarget.Latest);
  return syntax.statements.some(
    (statement) =>
      ts.isImportDeclaration(statement) &&
      !statement.importClause &&
      ts.isStringLiteral(statement.moduleSpecifier) &&
      statement.moduleSpecifier.text === "server-only",
  );
}

export function checkServerOnlyBoundaries(rootDir = ".") {
  const srcDir = path.join(rootDir, "src");
  const protectedFiles = walkFiles(srcDir)
    .filter((file) => /\.[cm]?[jt]sx?$/.test(file))
    .filter((file) => isProtectedServerPath(normalizeRelative(file, rootDir)));

  assert.ok(
    protectedFiles.some(
      (file) => normalizeRelative(file, rootDir) === "src/lib/env/server.ts",
    ),
    "src/lib/env/server.ts precisa existir na verificação de fronteira.",
  );

  for (const file of protectedFiles) {
    const source = readFileSync(file, "utf8");
    assert.ok(
      hasServerOnlyImport(file, source),
      `Módulo exclusivo do servidor precisa declarar import "server-only": ${file}`,
    );
  }
}

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lint } from "@google/design.md/linter";
import ts from "typescript";
import { surface } from "../../src/features/appearance/theme.mts";
import { checkThemeParity } from "./check-tokens.mjs";

function readCatalogPropertyKey(property, name, prefix) {
  assert.ok(
    property.name &&
      (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)),
  );
  const key = property.name.text;
  assert.ok(
    ts.isPropertyAssignment(property) &&
      ts.isStringLiteral(property.initializer),
  );
  assert.ok(
    property.initializer.text.split(/\s+/).includes(prefix + key),
    `Classe divergente em ${name}.${key}`,
  );
  return key;
}

function findCatalogMap(syntax, name) {
  for (const statement of syntax.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (declaration.name.getText(syntax) === name)
        return declaration.initializer;
    }
  }
  throw new Error(`Mapa ausente no catálogo: ${name}`);
}

function catalogMapKeys(source, name, prefix) {
  const syntax = ts.createSourceFile(
    "scales.tsx",
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const map = findCatalogMap(syntax, name);
  assert.ok(map && ts.isObjectLiteralExpression(map), `Mapa inválido: ${name}`);
  return new Set(
    map.properties.map((property) =>
      readCatalogPropertyKey(property, name, prefix),
    ),
  );
}

export function checkCatalogAndBranding({ designMarkdown }) {
  const { colors, typography, rounded, spacing } =
    lint(designMarkdown).designSystem;
  const scales = readFileSync("src/features/design-system/scales.tsx", "utf8");
  for (const [map, keys, prefix = ""] of [
    ["colorSwatchClasses", checkThemeParity(colors), "bg-"],
    [
      "typographyClasses",
      new Set(Array.from(typography.keys(), (key) => `text-${key}`)),
    ],
    [
      "radiusClasses",
      new Set(Array.from(rounded.keys(), (key) => `rounded-${key}`)),
    ],
    ["spacingClasses", new Set(spacing.keys()), "w-"],
  ]) {
    assert.deepEqual(
      catalogMapKeys(scales, map, prefix),
      keys,
      `Tokens divergentes em ${map}`,
    );
  }

  const darkSurface = colors.get("dark.surface").hex.toLowerCase();
  const lightSurface = colors.get("light.surface").hex.toLowerCase();
  assert.equal(
    surface.dark.toLowerCase(),
    darkSurface,
    "Cor do navegador em Obsidian",
  );
  assert.equal(
    surface.light.toLowerCase(),
    lightSurface,
    "Cor do navegador em Alabaster",
  );
  const icon = readFileSync("src/app/icon.svg", "utf8");
  const iconColors = new Set(
    Array.from(icon.matchAll(/(?:fill|stroke)="(#[\da-f]+)"/gi), ([, color]) =>
      color.toLowerCase(),
    ),
  );
  assert.deepEqual(
    iconColors,
    new Set([darkSurface, lightSurface]),
    "O ícone deve usar as cores de fundo dos dois temas",
  );
}

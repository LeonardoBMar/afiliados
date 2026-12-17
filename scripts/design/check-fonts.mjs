import assert from "node:assert/strict";
import ts from "typescript";

const REQUIRED_LAYOUT_FONTS = [
  ["Inter", "--font-inter"],
  ["JetBrains_Mono", "--font-jetbrains-mono"],
];

function checkFontTokens(inlineTheme) {
  const fontSans = inlineTheme.get("--font-sans");
  const fontMono = inlineTheme.get("--font-mono");

  assert.ok(
    fontSans?.startsWith("var(--font-inter)"),
    `--font-sans deve vincular var(--font-inter), encontrado: ${fontSans}`,
  );
  assert.ok(
    !fontSans.includes("--font-jetbrains-mono"),
    `--font-sans não pode referenciar JetBrains Mono: ${fontSans}`,
  );
  assert.ok(
    fontMono?.startsWith("var(--font-jetbrains-mono)"),
    `--font-mono deve vincular var(--font-jetbrains-mono), encontrado: ${fontMono}`,
  );
  assert.ok(
    !fontMono.includes("--font-inter"),
    `--font-mono não pode referenciar Inter: ${fontMono}`,
  );
}

function readFontVariableOption(call, layout) {
  const options = call.arguments[0];
  if (!options || !ts.isObjectLiteralExpression(options)) return null;
  const variable = options.properties.find(
    (prop) =>
      ts.isPropertyAssignment(prop) && prop.name.getText(layout) === "variable",
  );
  if (!variable || !ts.isStringLiteral(variable.initializer)) return null;
  return variable.initializer.text;
}

function recordFontDeclaration(node, layout, fonts) {
  if (
    !ts.isVariableDeclaration(node) ||
    !node.initializer ||
    !ts.isCallExpression(node.initializer)
  )
    return;
  const variable = readFontVariableOption(node.initializer, layout);
  if (!variable) return;
  fonts.set(node.initializer.expression.getText(layout), {
    binding: node.name.getText(layout),
    variable,
  });
}

function collectClassBindings(child, layout, applied) {
  if (ts.isPropertyAccessExpression(child) && child.name.text === "variable") {
    applied.add(child.expression.getText(layout));
  }
  ts.forEachChild(child, (nested) =>
    collectClassBindings(nested, layout, applied),
  );
}

function recordHtmlClassBindings(node, layout, applied) {
  if (!ts.isJsxOpeningElement(node) || node.tagName.getText(layout) !== "html")
    return;
  const classes = node.attributes.properties.find(
    (prop) =>
      ts.isJsxAttribute(prop) && prop.name.getText(layout) === "className",
  );
  if (classes?.initializer)
    collectClassBindings(classes.initializer, layout, applied);
}

function inspectLayoutFonts(layoutSource) {
  const layout = ts.createSourceFile(
    "layout.tsx",
    layoutSource,
    ts.ScriptTarget.Latest,
  );
  const fonts = new Map();
  const applied = new Set();

  function inspect(node) {
    recordFontDeclaration(node, layout, fonts);
    recordHtmlClassBindings(node, layout, applied);
    ts.forEachChild(node, inspect);
  }
  inspect(layout);
  return { fonts, applied };
}

export function checkFontBindings(inlineTheme, layoutSource) {
  checkFontTokens(inlineTheme);
  const { fonts, applied } = inspectLayoutFonts(layoutSource);
  for (const [name, expected] of REQUIRED_LAYOUT_FONTS) {
    const font = fonts.get(name);
    assert.equal(
      font?.variable,
      expected,
      `Revise a variável de ${name} no layout.`,
    );
    assert.ok(
      applied.has(font.binding),
      `Aplique ${name} no className de <html>.`,
    );
  }
}

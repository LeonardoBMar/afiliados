import assert from "node:assert/strict";
import { contrastRatio, lint } from "@google/design.md/linter";
import postcss from "postcss";
import { cssLengthToReferencePixels } from "../../src/lib/css-length.mts";
import { checkFontBindings } from "./check-fonts.mjs";

const EXTRA_ALLOWED_THEME_PROPS = new Set(["--inset-shadow-specular"]);
const CONTRAST_PAIRS = [
  ["outline-control", "surface", 3],
  ["outline-control", "surface-container-low", 3],
  ["outline-control", "secondary", 3],
  ["info", "surface", 4.5],
  ["info", "surface-container-low", 3],
  ["error-text", "surface-container-low", 4.5],
  ["on-disabled", "disabled", 4.5],
];

export function collectThemeBlocks(css) {
  const inlineTheme = new Map();
  const staticTheme = new Map();

  css.walkAtRules("theme", (rule) => {
    const params = rule.params.trim();
    assert.ok(
      params === "" || params === "inline",
      `Modificador @theme não permitido: "${params}"`,
    );
    const target = params === "inline" ? inlineTheme : staticTheme;
    rule.walkDecls((decl) => {
      assert.ok(
        !target.has(decl.prop),
        `Propriedade duplicada em @theme${params ? ` ${params}` : ""}: ${decl.prop}`,
      );
      target.set(decl.prop, decl.value);
    });
  });

  return { inlineTheme, staticTheme };
}

export function checkThemeParity(colors) {
  const roles = (theme) =>
    new Set(
      [...colors.keys()]
        .filter((key) => key.startsWith(theme + "."))
        .map((key) => key.slice(theme.length + 1)),
    );
  const darkRoles = roles("dark");
  assert.deepEqual(
    darkRoles,
    roles("light"),
    "Obsidian e Alabaster precisam dos mesmos papéis de cor.",
  );
  return darkRoles;
}

function collectRawPalette(css) {
  const palette = new Map();
  let foundRawRoot = false;
  css.walkRules((rule) => {
    const selectors = new Set(
      rule.selectors.map((selector) => selector.trim()),
    );
    if (!selectors.has(":root") || selectors.size !== 1) return;
    rule.walkDecls(/^--raw-/, ({ prop, value }) => {
      assert.ok(!palette.has(prop), `Cor primitiva duplicada: ${prop}`);
      palette.set(prop, value);
      foundRawRoot = true;
    });
  });
  assert.ok(
    foundRawRoot && palette.size > 0,
    "src/styles/tokens.css precisa declarar --raw-* em :root.",
  );
  return palette;
}

function checkThemeResets(inlineTheme, staticTheme) {
  assert.equal(
    inlineTheme.get("--color-*"),
    "initial",
    "Desative a paleta padrão do Tailwind com --color-*: initial em @theme inline.",
  );
  assert.equal(
    staticTheme.get("--radius-*"),
    "initial",
    "Desative os raios padrão do Tailwind com --radius-*: initial em @theme.",
  );
  assert.equal(
    staticTheme.get("--text-*"),
    "initial",
    "Desative a escala tipográfica padrão com --text-*: initial em @theme.",
  );
}

function collectPublicColors(inlineTheme) {
  const publicColors = new Map();
  for (const [prop, value] of inlineTheme) {
    if (prop !== "--color-*" && prop.startsWith("--color-")) {
      publicColors.set(prop.slice("--color-".length), value);
    }
  }
  return publicColors;
}

function resolvePrimitives(palette) {
  // Use o mesmo conversor OKLCH → sRGB do linter para comparar CSS e documentação.
  const rawColors = Array.from(
    palette,
    ([key, value]) => `  ${key.slice(2)}: ${value}`,
  );
  return lint(`---\nname: KuroTech\ncolors:\n${rawColors.join("\n")}\n---`)
    .designSystem.colors;
}

function matchesThemeRule(rule, mode) {
  const selectors = new Set(rule.selectors.map((selector) => selector.trim()));
  if (mode === "dark") {
    if (!selectors.has(".dark")) return false;
    assert.ok(
      selectors.has(":root"),
      "O tema Obsidian precisa declarar ambos os seletores :root e .dark.",
    );
    return true;
  }
  return selectors.has(".light");
}

function checkColorDeclaration(decl, mode, context) {
  assert.ok(
    decl.prop.startsWith("--"),
    `Declaração inesperada em .${mode}: ${decl.prop}`,
  );
  const name = decl.prop.slice(2);
  const key = `${mode}.${name}`;
  assert.ok(!context.checked.has(key), `Cor duplicada em ${key}`);
  const primitive = /^var\(--(raw-[\w-]+)\)$/.exec(decl.value)?.[1];
  const color = context.primitives.get(primitive);
  assert.ok(color, `Cor primitiva inválida em ${key}`);
  assert.equal(
    color.hex,
    context.documented.get(key)?.hex,
    `Cor divergente em ${key}`,
  );
  assert.equal(
    context.publicColors.get(name),
    `var(${decl.prop})`,
    `Revise --color-${name}`,
  );
  context.checked.add(key);
}

function checkModeContrast(mode, documented) {
  for (const [foreground, background, minimum] of CONTRAST_PAIRS) {
    const ratio = contrastRatio(
      documented.get(`${mode}.${foreground}`),
      documented.get(`${mode}.${background}`),
    );
    assert.ok(
      ratio >= minimum,
      `Contraste insuficiente entre ${foreground} e ${background} em ${mode}`,
    );
  }
  assert.notEqual(
    documented.get(`${mode}.primary`).hex,
    documented.get(`${mode}.primary-hover`).hex,
    `O hover de primary precisa ser distinguível em ${mode}`,
  );
}

function checkThemeMode(css, mode, context) {
  let matchedRules = 0;
  let colorScheme = null;

  css.walkRules((rule) => {
    if (!matchesThemeRule(rule, mode)) return;
    matchedRules += 1;
    rule.walkDecls((decl) => {
      if (decl.prop === "color-scheme") {
        colorScheme = decl.value;
        return;
      }
      checkColorDeclaration(decl, mode, context);
    });
  });

  assert.equal(
    matchedRules,
    1,
    `Esperada exatamente 1 regra para o tema ${mode} em src/styles/tokens.css.`,
  );
  assert.equal(
    colorScheme,
    mode,
    `color-scheme divergente no tema ${mode}: encontrado ${colorScheme}`,
  );
  checkModeContrast(mode, context.documented);
}

function checkDimension(theme, name, dimension) {
  const actual = theme.get(name);
  assert.equal(dimension.unit, "px", `Use px em DESIGN.md para ${name}`);
  assert.equal(
    cssLengthToReferencePixels(actual),
    dimension.value,
    `Dimensão divergente em ${name}: esperado ${dimension.value}px, encontrado ${actual}`,
  );
}

function checkTypographyTokens(staticTheme, typography, expectedStaticProps) {
  for (const [name, token] of typography) {
    const property = `--text-${name}`;
    checkDimension(staticTheme, property, token.fontSize);
    checkDimension(staticTheme, `${property}--line-height`, token.lineHeight);
    checkDimension(
      staticTheme,
      `${property}--letter-spacing`,
      token.letterSpacing,
    );
    assert.equal(
      staticTheme.get(`${property}--font-weight`),
      String(token.fontWeight),
      `Peso divergente em ${name}`,
    );
    assert.equal(
      token.fontFamily,
      name.startsWith("mono-") ? "JetBrains Mono" : "Inter",
      `Fonte divergente em ${name}`,
    );
    expectedStaticProps.add(property);
    expectedStaticProps.add(`${property}--line-height`);
    expectedStaticProps.add(`${property}--font-weight`);
    expectedStaticProps.add(`${property}--letter-spacing`);
  }
}

function checkSpacingAndRadius(staticTheme, designSystem, expectedStaticProps) {
  for (const [name, token] of designSystem.spacing) {
    const property = `--spacing-${name}`;
    checkDimension(staticTheme, property, token);
    expectedStaticProps.add(property);
  }
  for (const [name, token] of designSystem.rounded) {
    if (name === "full") {
      // rounded-full é uma utilidade nativa de raio máximo do Tailwind.
      assert.equal(token.value, 9999);
      assert.equal(token.unit, "px");
      continue;
    }
    const property = `--radius-${name}`;
    checkDimension(staticTheme, property, token);
    expectedStaticProps.add(property);
  }
}

function checkMotionTokens(staticTheme, motion, expectedStaticProps) {
  for (const [name, token] of motion) {
    const property = `--transition-duration-${name}`;
    assert.equal(
      staticTheme.get(property),
      token.duration,
      `Duração divergente em ${name}`,
    );
    assert.equal(
      staticTheme.get("--ease-ui"),
      token.timingFunction,
      `Curva divergente em ${name}`,
    );
    assert.equal(token.delay, "0ms", `Atraso inesperado em ${name}`);
    expectedStaticProps.add(property);
  }
}

function checkDimensionTokens(staticTheme, designSystem) {
  const expectedStaticProps = new Set([
    "--radius-*",
    "--text-*",
    "--ease-ui",
    ...EXTRA_ALLOWED_THEME_PROPS,
  ]);
  checkTypographyTokens(
    staticTheme,
    designSystem.typography,
    expectedStaticProps,
  );
  checkSpacingAndRadius(staticTheme, designSystem, expectedStaticProps);
  checkMotionTokens(staticTheme, designSystem.motion, expectedStaticProps);
  assert.deepEqual(
    new Set(staticTheme.keys()),
    expectedStaticProps,
    "Os tokens declarados em @theme devem corresponder bidirecionalmente a DESIGN.md.",
  );
}

function checkInlineThemeCompleteness(
  inlineTheme,
  publicColors,
  documentedColorNames,
) {
  assert.deepEqual(
    new Set(publicColors.keys()),
    documentedColorNames,
    "As cores expostas em @theme inline precisam corresponder exatamente a DESIGN.md.",
  );
  const expectedInlineProps = new Set([
    "--color-*",
    "--font-sans",
    "--font-mono",
    ...Array.from(documentedColorNames, (name) => `--color-${name}`),
  ]);
  assert.deepEqual(
    new Set(inlineTheme.keys()),
    expectedInlineProps,
    "Propriedades inesperadas ou ausentes em @theme inline.",
  );
}

export function verifyDesignSystem({
  designMarkdown,
  tokensCss,
  layoutSource,
  silent = false,
}) {
  const report = lint(designMarkdown, { filePath: "DESIGN.md" });
  if (!silent) {
    for (const finding of report.findings) {
      console.log(finding.path ?? finding.rule, finding.message);
    }
  }
  assert.equal(
    report.summary.errors + report.summary.warnings,
    0,
    "Revise DESIGN.md",
  );

  const css = postcss.parse(tokensCss);
  const { inlineTheme, staticTheme } = collectThemeBlocks(css);
  const palette = collectRawPalette(css);
  checkThemeResets(inlineTheme, staticTheme);
  checkFontBindings(inlineTheme, layoutSource);

  const publicColors = collectPublicColors(inlineTheme);
  const documented = report.designSystem.colors;
  const documentedColorNames = checkThemeParity(documented);
  const context = {
    primitives: resolvePrimitives(palette),
    documented,
    publicColors,
    checked: new Set(),
  };

  for (const mode of ["dark", "light"]) checkThemeMode(css, mode, context);
  assert.deepEqual(
    context.checked,
    new Set(documented.keys()),
    "Revise a paleta de src/styles/tokens.css",
  );
  checkInlineThemeCompleteness(inlineTheme, publicColors, documentedColorNames);
  checkDimensionTokens(staticTheme, report.designSystem);
}

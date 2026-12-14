import assert from "node:assert/strict";
import { readFileSync, realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { contrastRatio, lint } from "@google/design.md/linter";
import postcss from "postcss";
import ts from "typescript";
import { surface } from "../src/features/appearance/theme.mts";
import { cssLengthToReferencePixels } from "../src/lib/css-length.mts";

const EXTRA_ALLOWED_THEME_PROPS = new Set(["--inset-shadow-specular"]);

function collectThemeBlocks(css) {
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

function checkDimension(theme, name, dimension) {
  const actual = theme.get(name);
  assert.equal(dimension.unit, "px", `Use px em DESIGN.md para ${name}`);
  assert.equal(
    cssLengthToReferencePixels(actual),
    dimension.value,
    `Dimensão divergente em ${name}: esperado ${dimension.value}px, encontrado ${actual}`,
  );
}

function checkFontBindings(inlineTheme, layoutSource) {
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

  const layout = ts.createSourceFile(
    "layout.tsx",
    layoutSource,
    ts.ScriptTarget.Latest,
  );
  const fonts = new Map();
  const applied = new Set();

  function inspect(node) {
    if (
      ts.isVariableDeclaration(node) &&
      node.initializer &&
      ts.isCallExpression(node.initializer)
    ) {
      const call = node.initializer;
      const options = call.arguments[0];
      if (options && ts.isObjectLiteralExpression(options)) {
        const variable = options.properties.find(
          (prop) =>
            ts.isPropertyAssignment(prop) &&
            prop.name.getText(layout) === "variable",
        );
        if (variable && ts.isStringLiteral(variable.initializer)) {
          fonts.set(call.expression.getText(layout), {
            binding: node.name.getText(layout),
            variable: variable.initializer.text,
          });
        }
      }
    }
    if (
      ts.isJsxOpeningElement(node) &&
      node.tagName.getText(layout) === "html"
    ) {
      const classes = node.attributes.properties.find(
        (prop) =>
          ts.isJsxAttribute(prop) && prop.name.getText(layout) === "className",
      );
      function collectClass(child) {
        if (
          ts.isPropertyAccessExpression(child) &&
          child.name.text === "variable"
        ) {
          applied.add(child.expression.getText(layout));
        }
        ts.forEachChild(child, collectClass);
      }
      if (classes?.initializer) collectClass(classes.initializer);
    }
    ts.forEachChild(node, inspect);
  }
  inspect(layout);
  for (const [name, expected] of [
    ["Inter", "--font-inter"],
    ["JetBrains_Mono", "--font-jetbrains-mono"],
  ]) {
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

function checkThemeParity(colors) {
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

export function verifyDesignSystem({
  designMarkdown,
  tokensCss,
  layoutSource,
  silent = false,
}) {
  const report = lint(designMarkdown, {
    filePath: "DESIGN.md",
  });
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
  const palette = new Map();
  let foundRawRoot = false;

  css.walkRules((rule) => {
    const selectors = new Set(
      rule.selectors.map((selector) => selector.trim()),
    );
    if (selectors.has(":root") && selectors.size === 1) {
      rule.walkDecls(/^--raw-/, ({ prop, value }) => {
        assert.ok(!palette.has(prop), `Cor primitiva duplicada: ${prop}`);
        palette.set(prop, value);
        foundRawRoot = true;
      });
    }
  });
  assert.ok(
    foundRawRoot && palette.size > 0,
    "src/styles/tokens.css precisa declarar --raw-* em :root.",
  );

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

  checkFontBindings(inlineTheme, layoutSource);

  const publicColors = new Map();
  for (const [prop, value] of inlineTheme) {
    if (prop === "--color-*") continue;
    if (prop.startsWith("--color-")) {
      publicColors.set(prop.slice("--color-".length), value);
    }
  }

  // Use o mesmo conversor OKLCH → sRGB do linter para comparar CSS e documentação.
  const rawColors = Array.from(
    palette,
    ([key, value]) => `  ${key.slice(2)}: ${value}`,
  );
  const primitives = lint(
    `---\nname: KuroTech\ncolors:\n${rawColors.join("\n")}\n---`,
  ).designSystem.colors;
  const documented = report.designSystem.colors;
  const documentedColorNames = checkThemeParity(documented);

  const checked = new Set();
  for (const mode of ["dark", "light"]) {
    let matchedRules = 0;
    let colorScheme = null;

    css.walkRules((rule) => {
      const selectors = new Set(
        rule.selectors.map((selector) => selector.trim()),
      );
      if (mode === "dark") {
        if (!selectors.has(".dark")) return;
        assert.ok(
          selectors.has(":root"),
          "O tema Obsidian precisa declarar ambos os seletores :root e .dark.",
        );
      } else {
        if (!selectors.has(".light")) return;
      }

      matchedRules += 1;
      rule.walkDecls((decl) => {
        if (decl.prop === "color-scheme") {
          colorScheme = decl.value;
          return;
        }
        assert.ok(
          decl.prop.startsWith("--"),
          `Declaração inesperada em .${mode}: ${decl.prop}`,
        );
        const name = decl.prop.slice(2);
        const key = `${mode}.${name}`;
        assert.ok(!checked.has(key), `Cor duplicada em ${key}`);
        const primitive = /^var\(--(raw-[\w-]+)\)$/.exec(decl.value)?.[1];
        const color = primitives.get(primitive);
        assert.ok(color, `Cor primitiva inválida em ${key}`);
        assert.equal(
          color.hex,
          documented.get(key)?.hex,
          `Cor divergente em ${key}`,
        );
        assert.equal(
          publicColors.get(name),
          `var(${decl.prop})`,
          `Revise --color-${name}`,
        );
        checked.add(key);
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

    const pairs = [
      ["outline-control", "surface", 3],
      ["outline-control", "surface-container-low", 3],
      ["outline-control", "secondary", 3],
      ["info", "surface", 4.5],
      ["info", "surface-container-low", 3],
      ["error-text", "surface-container-low", 4.5],
      ["on-disabled", "disabled", 4.5],
    ];
    for (const [foreground, background, minimum] of pairs) {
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

  assert.deepEqual(
    checked,
    new Set(documented.keys()),
    "Revise a paleta de src/styles/tokens.css",
  );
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

  checkDimensionTokens(staticTheme, report.designSystem);
}

function checkDimensionTokens(staticTheme, designSystem) {
  const { typography, spacing, rounded, motion } = designSystem;
  const expectedStaticProps = new Set([
    "--radius-*",
    "--text-*",
    "--ease-ui",
    ...EXTRA_ALLOWED_THEME_PROPS,
  ]);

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

  for (const [name, token] of spacing) {
    const property = `--spacing-${name}`;
    checkDimension(staticTheme, property, token);
    expectedStaticProps.add(property);
  }

  for (const [name, token] of rounded) {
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

  assert.deepEqual(
    new Set(staticTheme.keys()),
    expectedStaticProps,
    "Os tokens declarados em @theme devem corresponder bidirecionalmente a DESIGN.md.",
  );
}

export function runRegressionSelfChecks(baseline) {
  function rejectCssMutation(change, expected) {
    const css = postcss.parse(baseline.tokensCss);
    change(css);
    const tokensCss = css.toString();
    assert.notEqual(
      tokensCss,
      baseline.tokensCss,
      "A mutação precisa alterar o CSS.",
    );
    assert.throws(
      () => verifyDesignSystem({ ...baseline, tokensCss, silent: true }),
      expected,
    );
  }

  rejectCssMutation((css) => {
    css.walkDecls(/^--text-[a-z]+-[a-z]+$/, (decl) => {
      decl.value = decl.value === "1px" ? "2px" : "1px";
      return false;
    });
  }, /Dimensão divergente/);
  rejectCssMutation((css) => {
    css.walkDecls("--font-mono", (decl) => {
      decl.value = "var(--font-inter)";
    });
  }, /--font-mono/);
  rejectCssMutation((css) => {
    css.walkRules((rule) => {
      if (rule.selectors.includes(".dark")) rule.selector = ".dark";
    });
  }, /Obsidian/);
  rejectCssMutation((css) => {
    css.walkDecls("--color-*", (decl) => {
      decl.remove();
    });
  }, /paleta padrão/);
  for (const prop of ["--text-fora-do-contrato", "--shadow-extra"]) {
    rejectCssMutation((css) => {
      css.walkAtRules("theme", (rule) => {
        if (!rule.params) rule.append({ prop, value: "1rem" });
      });
    }, /bidirecionalmente/);
  }

  const missingFont = baseline.layoutSource.replace(
    /\$\{\s*\w+\.variable\s*\}/,
    "",
  );
  assert.throws(
    () =>
      checkFontBindings(
        collectThemeBlocks(postcss.parse(baseline.tokensCss)).inlineTheme,
        missingFont,
      ),
    /className/,
  );
  assert.throws(
    () =>
      checkThemeParity(
        new Map([
          ["dark.surface", true],
          ["light.surface", true],
          ["dark.extra", true],
        ]),
      ),
    /mesmos papéis/,
  );
}

function catalogMapKeys(source, name, prefix) {
  const syntax = ts.createSourceFile(
    "scales.tsx",
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  for (const statement of syntax.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (declaration.name.getText(syntax) !== name) continue;
      const map = declaration.initializer;
      assert.ok(
        map && ts.isObjectLiteralExpression(map),
        `Mapa inválido: ${name}`,
      );
      return new Set(
        map.properties.map((property) => {
          assert.ok(
            property.name &&
              (ts.isIdentifier(property.name) ||
                ts.isStringLiteral(property.name)),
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
        }),
      );
    }
  }
  throw new Error(`Mapa ausente no catálogo: ${name}`);
}

function checkCatalogAndBranding({ designMarkdown }) {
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

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  const baseline = {
    designMarkdown: readFileSync("DESIGN.md", "utf8"),
    tokensCss: readFileSync("src/styles/tokens.css", "utf8"),
    layoutSource: readFileSync("src/app/layout.tsx", "utf8"),
  };

  verifyDesignSystem(baseline);
  runRegressionSelfChecks(baseline);
  checkCatalogAndBranding(baseline);
  console.log(
    "Cores, fontes, seletores, namespaces, tipografia, espaçamento, raios e movimento verificados bidirecionalmente.",
  );
}

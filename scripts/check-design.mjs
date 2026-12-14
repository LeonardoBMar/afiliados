import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { contrastRatio, lint } from "@google/design.md/linter";
import postcss from "postcss";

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

function checkDimension(theme, name, dimension, fallback) {
  const actual = theme.get(name) ?? fallback;
  assert.equal(dimension.unit, "px", `Use px em DESIGN.md para ${name}`);
  const rem = /^(-?[\d.]+)rem$/.exec(actual ?? "");
  const pixels = rem ? Number(rem[1]) * 16 : Number.parseFloat(actual);
  assert.ok(
    (rem || /^-?[\d.]+px$/.test(actual ?? "")) && pixels === dimension.value,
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

  if (layoutSource !== undefined) {
    assert.match(
      layoutSource,
      /Inter\(\s*\{[\s\S]*?variable:\s*["']--font-inter["']/,
      "src/app/layout.tsx deve associar Inter à variável --font-inter.",
    );
    assert.match(
      layoutSource,
      /JetBrains_Mono\(\s*\{[\s\S]*?variable:\s*["']--font-jetbrains-mono["']/,
      "src/app/layout.tsx deve associar JetBrains_Mono à variável --font-jetbrains-mono.",
    );
  }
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
  const documentedColorNames = new Set(
    Array.from(documented.keys(), (key) => key.slice(key.indexOf(".") + 1)),
  );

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

  const { typography, spacing, rounded, motion } = report.designSystem;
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
      "0px",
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
    if (staticTheme.has(`${property}--letter-spacing`)) {
      expectedStaticProps.add(`${property}--letter-spacing`);
    }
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

function runRegressionSelfChecks(baseline) {
  const mutations = [
    {
      name: "alterar tamanho de fonte documentado",
      mutate: (input) => ({
        ...input,
        designMarkdown: input.designMarkdown.replace(
          "fontSize: 56px",
          "fontSize: 52px",
        ),
      }),
    },
    {
      name: "trocar JetBrains Mono por Inter no CSS",
      mutate: (input) => ({
        ...input,
        tokensCss: input.tokensCss.replace(
          "--font-mono: var(--font-jetbrains-mono)",
          "--font-mono: var(--font-inter)",
        ),
      }),
    },
    {
      name: "remover :root do tema Obsidian",
      mutate: (input) => ({
        ...input,
        tokensCss: input.tokensCss.replace(/:root,\r?\n\.dark \{/, ".dark {"),
      }),
    },
    {
      name: "adicionar escala tipográfica fora do contrato",
      mutate: (input) => ({
        ...input,
        tokensCss: input.tokensCss.replace(
          "--text-*: initial;",
          "--text-*: initial;\n  --text-fora-do-contrato: 2rem;",
        ),
      }),
    },
    {
      name: "reativar a paleta padrão do Tailwind",
      mutate: (input) => ({
        ...input,
        tokensCss: input.tokensCss.replace("--color-*: initial;", ""),
      }),
    },
    {
      name: "adicionar namespace não autorizado em @theme",
      mutate: (input) => ({
        ...input,
        tokensCss: input.tokensCss.replace(
          "--ease-ui:",
          "--shadow-extra: 0 2px 4px black;\n  --ease-ui:",
        ),
      }),
    },
  ];

  for (const testCase of mutations) {
    const mutated = testCase.mutate(baseline);
    assert.notDeepEqual(
      mutated,
      baseline,
      `Mutação de regressão não aplicada: ${testCase.name}`,
    );
    assert.throws(
      () => verifyDesignSystem({ ...mutated, silent: true }),
      `Verificador visual deveria falhar para: ${testCase.name}`,
    );
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const baseline = {
    designMarkdown: readFileSync("DESIGN.md", "utf8"),
    tokensCss: readFileSync("src/styles/tokens.css", "utf8"),
    layoutSource: readFileSync("src/app/layout.tsx", "utf8"),
  };

  verifyDesignSystem(baseline);
  runRegressionSelfChecks(baseline);
  console.log(
    "Cores, fontes, seletores, namespaces, tipografia, espaçamento, raios e movimento verificados bidirecionalmente.",
  );
}

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contrastRatio, lint } from "@google/design.md/linter";
import postcss from "postcss";

const report = lint(readFileSync("DESIGN.md", "utf8"), {
  filePath: "DESIGN.md",
});
for (const finding of report.findings) {
  console.log(finding.path ?? finding.rule, finding.message);
}
assert.equal(
  report.summary.errors + report.summary.warnings,
  0,
  "Revise DESIGN.md",
);

const css = postcss.parse(readFileSync("src/styles/tokens.css", "utf8"));
const palette = new Map();
const publicColors = new Map();
const theme = new Map();
css.walkAtRules("theme", (rule) => {
  rule.walkDecls((decl) => theme.set(decl.prop, decl.value));
});
css.walkDecls(/^--raw-/, ({ prop, value }) => palette.set(prop, value));
css.walkDecls(/^--color-/, ({ prop, value }) => {
  if (prop !== "--color-*")
    publicColors.set(prop.slice("--color-".length), value);
});

// Use o mesmo conversor OKLCH → sRGB do linter para comparar CSS e documentação.
const rawColors = Array.from(
  palette,
  ([key, value]) => `  ${key.slice(2)}: ${value}`,
);
const primitives = lint(
  `---\nname: KuroTech\ncolors:\n${rawColors.join("\n")}\n---`,
).designSystem.colors;
const documented = report.designSystem.colors;
const checked = new Set();
for (const mode of ["dark", "light"]) {
  css.walkRules((rule) => {
    if (!rule.selectors.includes(`.${mode}`)) return;
    rule.walkDecls(/^--/, ({ prop, value }) => {
      const name = prop.slice(2);
      const key = `${mode}.${name}`;
      const primitive = /^var\(--(raw-[\w-]+)\)$/.exec(value)?.[1];
      const color = primitives.get(primitive);
      assert.ok(color, `Cor primitiva inválida em ${key}`);
      assert.equal(
        color.hex,
        documented.get(key)?.hex,
        `Cor divergente em ${key}`,
      );
      assert.equal(
        publicColors.get(name),
        `var(${prop})`,
        `Revise --color-${name}`,
      );
      checked.add(key);
    });
  });
  const pairs = [
    ["outline-control", "surface", 3],
    ["outline-control", "surface-container-low", 3],
    ["outline-control", "secondary", 3],
    ["info", "surface", 4.5],
    ["info", "surface-container-low", 3],
    ["error-text", "surface-container-low", 4.5],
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

function checkDimension(name, dimension, fallback) {
  const actual = theme.get(name) ?? fallback;
  assert.equal(dimension.unit, "px", `Use px em DESIGN.md para ${name}`);
  const rem = /^(-?[\d.]+)rem$/.exec(actual ?? "");
  const pixels = rem ? Number(rem[1]) * 16 : Number.parseFloat(actual);
  assert.ok(
    (rem || /^-?[\d.]+px$/.test(actual ?? "")) && pixels === dimension.value,
    `Dimensão divergente em ${name}: esperado ${dimension.value}px, encontrado ${actual}`,
  );
}

const { typography, spacing, rounded, motion } = report.designSystem;
assert.equal(
  theme.get("--text-*"),
  "initial",
  "Desative a escala tipográfica padrão",
);
for (const [name, token] of typography) {
  const property = `--text-${name}`;
  checkDimension(property, token.fontSize);
  checkDimension(`${property}--line-height`, token.lineHeight);
  checkDimension(`${property}--letter-spacing`, token.letterSpacing, "0px");
  assert.equal(
    theme.get(`${property}--font-weight`),
    String(token.fontWeight),
    `Peso divergente em ${name}`,
  );
  assert.equal(
    token.fontFamily,
    name.startsWith("mono-") ? "JetBrains Mono" : "Inter",
    `Fonte divergente em ${name}`,
  );
}
for (const [name, token] of spacing) {
  checkDimension(`--spacing-${name}`, token);
}
for (const [name, token] of rounded) {
  if (name === "full") {
    // rounded-full é uma utilidade nativa de raio máximo do Tailwind.
    assert.equal(token.value, 9999);
    assert.equal(token.unit, "px");
    continue;
  }
  checkDimension(`--radius-${name}`, token);
}
for (const [name, token] of motion) {
  assert.equal(
    theme.get(`--transition-duration-${name}`),
    token.duration,
    `Duração divergente em ${name}`,
  );
  assert.equal(
    theme.get("--ease-ui"),
    token.timingFunction,
    `Curva divergente em ${name}`,
  );
  assert.equal(token.delay, "0ms", `Atraso inesperado em ${name}`);
}
console.log("Cores, tipografia, espaçamento, raios e movimento verificados.");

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
  for (const role of ["outline-control", "info"]) {
    for (const surface of ["surface", "surface-container-low"]) {
      const ratio = contrastRatio(
        documented.get(`${mode}.${role}`),
        documented.get(`${mode}.${surface}`),
      );
      assert.ok(
        ratio >= 3,
        `Contraste insuficiente entre ${role} e ${surface} em ${mode}`,
      );
    }
  }
}
assert.deepEqual(
  checked,
  new Set(documented.keys()),
  "Revise a paleta de src/styles/tokens.css",
);
console.log(`${checked.size} cores verificadas no CSS e em DESIGN.md.`);

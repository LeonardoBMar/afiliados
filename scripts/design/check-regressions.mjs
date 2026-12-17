import assert from "node:assert/strict";
import postcss from "postcss";
import { checkFontBindings } from "./check-fonts.mjs";
import {
  checkThemeParity,
  collectThemeBlocks,
  verifyDesignSystem,
} from "./check-tokens.mjs";

function rejectCssMutation(baseline, change, expected) {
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

function runCssSelfChecks(baseline) {
  rejectCssMutation(
    baseline,
    (css) => {
      css.walkDecls(/^--text-[a-z]+-[a-z]+$/, (decl) => {
        decl.value = decl.value === "1px" ? "2px" : "1px";
        return false;
      });
    },
    /Dimensão divergente/,
  );
  rejectCssMutation(
    baseline,
    (css) => {
      css.walkDecls("--font-mono", (decl) => {
        decl.value = "var(--font-inter)";
      });
    },
    /--font-mono/,
  );
  rejectCssMutation(
    baseline,
    (css) => {
      css.walkRules((rule) => {
        if (rule.selectors.includes(".dark")) rule.selector = ".dark";
      });
    },
    /Obsidian/,
  );
  rejectCssMutation(
    baseline,
    (css) => {
      css.walkDecls("--color-*", (decl) => {
        decl.remove();
      });
    },
    /paleta padrão/,
  );
  for (const prop of ["--text-fora-do-contrato", "--shadow-extra"]) {
    rejectCssMutation(
      baseline,
      (css) => {
        css.walkAtRules("theme", (rule) => {
          if (!rule.params) rule.append({ prop, value: "1rem" });
        });
      },
      /bidirecionalmente/,
    );
  }
}

export function runRegressionSelfChecks(baseline) {
  runCssSelfChecks(baseline);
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

import { readFileSync } from "node:fs";
import postcss from "postcss";
import { describe, expect, it } from "vitest";
import {
  runRegressionSelfChecks,
  verifyDesignSystem,
} from "./check-design.mjs";

const baseline = {
  designMarkdown: readFileSync("DESIGN.md", "utf8"),
  tokensCss: readFileSync("src/styles/tokens.css", "utf8"),
  layoutSource: readFileSync("src/app/layout.tsx", "utf8"),
};

function mutateCss(change) {
  const css = postcss.parse(baseline.tokensCss);
  change(css);
  return css.toString();
}

describe("verificação do design system (caracterização)", () => {
  it("aprova a linha de base atual e executa os próprios testes de regressão", () => {
    expect(() =>
      verifyDesignSystem({ ...baseline, silent: true }),
    ).not.toThrow();
    expect(() => runRegressionSelfChecks(baseline)).not.toThrow();
  });

  it("rejeita modificadores @theme não permitidos e propriedades duplicadas", () => {
    const invalidModifier = mutateCss((css) => {
      css.walkAtRules("theme", (rule) => {
        if (!rule.params) {
          rule.params = "static";
          return false;
        }
      });
    });
    expect(() =>
      verifyDesignSystem({
        ...baseline,
        tokensCss: invalidModifier,
        silent: true,
      }),
    ).toThrow(/Modificador @theme não permitido/);

    const duplicateProp = mutateCss((css) => {
      css.walkAtRules("theme", (rule) => {
        if (!rule.params) {
          rule.append({ prop: "--ease-ui", value: "ease-out" });
          return false;
        }
      });
    });
    expect(() =>
      verifyDesignSystem({
        ...baseline,
        tokensCss: duplicateProp,
        silent: true,
      }),
    ).toThrow(/Propriedade duplicada em @theme/);
  });

  it("rejeita ausência de primitivas --raw-* e desativações obrigatórias de namespace", () => {
    const withoutRaw = mutateCss((css) => {
      css.walkDecls(/^--raw-/, (decl) => {
        decl.remove();
      });
    });
    expect(() =>
      verifyDesignSystem({ ...baseline, tokensCss: withoutRaw, silent: true }),
    ).toThrow(/--raw-\* em :root/);

    const withoutRadiusReset = mutateCss((css) => {
      css.walkDecls("--radius-*", (decl) => {
        decl.remove();
      });
    });
    expect(() =>
      verifyDesignSystem({
        ...baseline,
        tokensCss: withoutRadiusReset,
        silent: true,
      }),
    ).toThrow(/--radius-\*: initial/);

    const withoutTextReset = mutateCss((css) => {
      css.walkDecls("--text-*", (decl) => {
        decl.remove();
      });
    });
    expect(() =>
      verifyDesignSystem({
        ...baseline,
        tokensCss: withoutTextReset,
        silent: true,
      }),
    ).toThrow(/--text-\*: initial/);
  });

  it("rejeita vínculos de fonte inválidos no CSS ou no layout", () => {
    const crossedFont = mutateCss((css) => {
      css.walkDecls("--font-sans", (decl) => {
        decl.value = "var(--font-inter), var(--font-jetbrains-mono)";
      });
    });
    expect(() =>
      verifyDesignSystem({ ...baseline, tokensCss: crossedFont, silent: true }),
    ).toThrow(/--font-sans não pode referenciar JetBrains Mono/);

    const wrongVariable = baseline.layoutSource.replace(
      "--font-inter",
      "--font-errada",
    );
    expect(() =>
      verifyDesignSystem({
        ...baseline,
        layoutSource: wrongVariable,
        silent: true,
      }),
    ).toThrow(/Revise a variável de Inter no layout/);
  });

  it("rejeita color-scheme divergente, primitiva inválida e propriedade extra em @theme inline", () => {
    const wrongScheme = mutateCss((css) => {
      css.walkRules((rule) => {
        if (rule.selectors.includes(".light")) {
          rule.walkDecls("color-scheme", (decl) => {
            decl.value = "dark";
          });
        }
      });
    });
    expect(() =>
      verifyDesignSystem({ ...baseline, tokensCss: wrongScheme, silent: true }),
    ).toThrow(/color-scheme divergente no tema light/);

    const invalidPrimitive = mutateCss((css) => {
      css.walkRules((rule) => {
        if (rule.selectors.includes(".dark")) {
          rule.walkDecls("--surface", (decl) => {
            decl.value = "var(--raw-inexistente)";
          });
        }
      });
    });
    expect(() =>
      verifyDesignSystem({
        ...baseline,
        tokensCss: invalidPrimitive,
        silent: true,
      }),
    ).toThrow(/Cor primitiva inválida em dark\.surface/);

    const extraInline = mutateCss((css) => {
      css.walkAtRules("theme", (rule) => {
        if (rule.params.trim() === "inline") {
          rule.append({ prop: "--font-display", value: "var(--font-inter)" });
          return false;
        }
      });
    });
    expect(() =>
      verifyDesignSystem({ ...baseline, tokensCss: extraInline, silent: true }),
    ).toThrow(/Propriedades inesperadas ou ausentes em @theme inline/);
  });

  it("rejeita divergência em peso tipográfico, movimento e contraste mínimo", () => {
    const wrongWeight = mutateCss((css) => {
      css.walkDecls(/--font-weight$/, (decl) => {
        decl.value = "900";
        return false;
      });
    });
    expect(() =>
      verifyDesignSystem({ ...baseline, tokensCss: wrongWeight, silent: true }),
    ).toThrow(/Peso divergente/);

    const wrongDuration = mutateCss((css) => {
      css.walkDecls(/^--transition-duration-/, (decl) => {
        decl.value = "999ms";
        return false;
      });
    });
    expect(() =>
      verifyDesignSystem({
        ...baseline,
        tokensCss: wrongDuration,
        silent: true,
      }),
    ).toThrow(/Duração divergente/);

    let darkSurfacePrimitive = "";
    const sameHoverCss = mutateCss((css) => {
      css.walkRules((rule) => {
        if (!rule.selectors.includes(".dark")) return;
        rule.walkDecls("--primary", (decl) => {
          darkSurfacePrimitive = decl.value;
        });
        rule.walkDecls("--primary-hover", (decl) => {
          decl.value = darkSurfacePrimitive;
        });
      });
    });
    const sameHoverDesign = baseline.designMarkdown.replace(
      '    primary-hover: "#D4D4D8"',
      '    primary-hover: "#FFFFFF"',
    );
    expect(() =>
      verifyDesignSystem({
        ...baseline,
        designMarkdown: sameHoverDesign,
        tokensCss: sameHoverCss,
        silent: true,
      }),
    ).toThrow(/O hover de primary precisa ser distinguível em dark/);
  });
});

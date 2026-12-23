import "server-only";

import { readFileSync } from "node:fs";
import postcss from "postcss";
import { cssLengthToReferencePixels } from "@/lib/css-length.mts";
import { designTokensFile } from "@/lib/env/server";

export function createMeasureLookup(): (name: string) => number {
  const values = new Map<string, number>();
  if (!designTokensFile)
    throw new Error("Arquivo de tokens do catálogo não configurado.");
  const css = readFileSync(designTokensFile, "utf8");
  // Sem a origem, o PostCSS gera um ID aleatório durante a pré-renderização.
  postcss
    .parse(css, { from: designTokensFile })
    .walkAtRules("theme", (rule) => {
      if (rule.params.trim()) return;
      rule.walkDecls(/^--(?:radius|spacing)-/, ({ prop, value }) => {
        const pixels = cssLengthToReferencePixels(value);
        if (pixels !== undefined) values.set(prop, pixels);
      });
    });

  return (name) => {
    const value = values.get(name);
    if (value === undefined) {
      throw new Error(`Medida ausente no catálogo: ${name}`);
    }
    return value;
  };
}

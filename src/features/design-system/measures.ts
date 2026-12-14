import "server-only";

import { readFileSync } from "node:fs";
import postcss from "postcss";
import { designTokensFile } from "@/lib/env/server";
import { cssLengthToReferencePixels } from "@/lib/css-length.mts";

export function createMeasureLookup() {
  const values = new Map<string, number>();
  if (!designTokensFile)
    throw new Error("Arquivo de tokens do cat�logo n�o configurado.");
  const css = readFileSync(designTokensFile, "utf8");
  postcss.parse(css).walkAtRules("theme", (rule) => {
    if (rule.params.trim()) return;
    rule.walkDecls(/^--(?:radius|spacing)-/, ({ prop, value }) => {
      const pixels = cssLengthToReferencePixels(value);
      if (pixels !== undefined) values.set(prop, pixels);
    });
  });

  return (name: string) => {
    const value = values.get(name);
    if (value === undefined) {
      throw new Error(`Medida ausente no cat�logo: ${name}`);
    }
    return value;
  };
}

import "server-only";

import { readFileSync } from "node:fs";

// O catálogo exibe os pixels de referência do contrato (1 rem = 16 px).
export function readMeasures() {
  const values = new Map<string, number>();
  const css = readFileSync("src/styles/tokens.css", "utf8");
  const dimensions =
    /^\s*(--(?:radius|spacing)-[\w-]+):\s*(\d+(?:\.\d+)?)(rem|px);/gm;
  for (const [, name, value, unit] of css.matchAll(dimensions)) {
    if (name) values.set(name, Number(value) * (unit === "rem" ? 16 : 1));
  }

  return (name: string) => {
    const value = values.get(name);
    if (value === undefined)
      throw new Error(`Medida ausente no catálogo: ${name}`);
    return value;
  };
}

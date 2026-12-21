import { readFileSync } from "node:fs";

export function checkJourneys(report) {
  const lines = new Set(report.split(/\r?\n/));
  for (const id of [
    "E2E-01",
    "E2E-03",
    "E2E-09",
    "E2E-10",
    "E2E-11",
    "E2E-12",
  ]) {
    if (!lines.has("## " + id))
      throw new Error("Jornada ausente no relatório: " + id);
  }
}

if (import.meta.main)
  checkJourneys(readFileSync("build/playwright-dev/jornadas.md", "utf8"));

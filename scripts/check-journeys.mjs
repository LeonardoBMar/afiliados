import { readFileSync } from "node:fs";

import {
  journeyKey,
  parseResults,
  runId as currentRunId,
} from "./ci-results.mts";

export const requiredJourneys = [
  "E2E-01 @budget-limit",
  "E2E-01 @home-reopen",
  "E2E-01 @home-valorant",
  "E2E-02 @home-cotidiano",
  "E2E-02 @home-multitarefa",
  "E2E-03 @search-undo",
  "E2E-04 @bench-complete",
  "E2E-05 @bench-replace",
  "E2E-06 @guided-gaming",
  "E2E-06 @guided-study",
  "E2E-06 @guided-swap",
  "E2E-07 @guided-purchase",
  "E2E-08 @guided-replace",
  "E2E-08 @guided-stale",
  "E2E-09 @radar-price",
  "E2E-10 @metrics-expired",
  "E2E-10 @metrics-promotion",
  "E2E-10 @metrics-stock",
  "E2E-10 @metrics-price",
  "E2E-10 @metrics-failure",
  "E2E-10 @exit-expired",
  "E2E-10 @recovery-expired",
  "E2E-11 @session-theme",
  "E2E-11 @privacy-clear",
  "E2E-11 @privacy-cancel",
  "E2E-11 @build-reopen",
  "E2E-11 @panel-edit",
  "E2E-12 @concurrent-locks",
  "E2E-12 @concurrent-fallback",
  "E2E-12 @write-failure",
  "E2E-12 @quantity-conflict",
  "E2E-12 @stale-undo",
  "E2E-12 @concurrent-price",
];

function checkExecution(report, run, runId, requireSmoke) {
  const lines = new Set(report.split(/\r?\n/));
  if (!lines.has("Execução: " + runId))
    throw new Error("Relatório de outra execução ou sem identificação");
  if (run.status !== "passed")
    throw new Error("Execução Playwright: " + run.status);
  if (requireSmoke) checkSmoke(run.tests);
  return lines;
}

function checkSmoke(tests) {
  const essential = tests.filter((test) => test.smoke);
  if (
    essential.length !== 52 ||
    new Set(essential.map((test) => test.title)).size !== essential.length
  )
    throw new Error("Esperados 52 casos @smoke distintos");
  for (const { title, smoke } of tests)
    if (!smoke && journeyKey(title))
      throw new Error("Jornada sem @smoke: " + title);
}

export function checkJourneys(report, input, runId, requireSmoke = false) {
  const run = parseResults(input, runId);
  const lines = checkExecution(report, run, runId, requireSmoke);
  const pending = new Set(requiredJourneys);
  for (const { title, attempts } of run.tests) {
    const journey = journeyKey(title);
    if (!journey) continue;
    const { id, key } = journey;
    if (!requiredJourneys.includes(key))
      throw new Error("Caso não previsto: " + key);
    if (!pending.delete(key)) throw new Error("Caso duplicado: " + key);
    if (!lines.has("## " + id))
      throw new Error("Jornada ausente no relatório: " + id);
    if (!attempts.length || attempts.some((status) => status !== "passed"))
      throw new Error(
        "Caso sem aprovação limpa: " + key + " " + attempts.join(", "),
      );
  }
  if (pending.size)
    throw new Error("Casos ausentes: " + [...pending].join(", "));
}

if (import.meta.main) {
  const fast = process.argv.includes("--fast");
  const root = fast ? "build/ci-fast/" + currentRunId : "build";
  const read = (file) => readFileSync(root + "/playwright-dev/" + file, "utf8");
  checkJourneys(
    read("jornadas.md"),
    JSON.parse(read("results.json")),
    currentRunId,
    fast || process.argv.includes("--full"),
  );
}

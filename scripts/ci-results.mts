import type { FullResult, TestResult } from "@playwright/test/reporter";

const { CI_RUN_ID, GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT } = process.env;
export const runId =
  CI_RUN_ID ||
  (GITHUB_RUN_ID && GITHUB_RUN_ATTEMPT
    ? GITHUB_RUN_ID + "-" + GITHUB_RUN_ATTEMPT
    : undefined);

export type ProjectResults = {
  runId?: string;
  status: FullResult["status"];
  workers: number;
  runnerPeakRssKiB?: number;
  tests: { title: string; attempts: TestResult["status"][] }[];
};

export function projectSummary(results: ProjectResults, expectedId: string) {
  if (!expectedId || results.runId !== expectedId)
    throw new Error("Resultados de outra execução");
  const { status, workers, tests } = results;
  const summary = {
    status,
    workers,
    runnerPeakRssKiB: results.runnerPeakRssKiB,
    total: tests.length,
    passed: 0,
    flaky: 0,
    failed: 0,
    notRun: 0,
  };
  for (const { attempts } of tests) {
    const last = attempts.at(-1);
    if (!last || last === "skipped") summary.notRun++;
    else if (last !== "passed") summary.failed++;
    else if (attempts.some((value) => value !== "passed")) summary.flaky++;
    else summary.passed++;
  }
  return summary;
}

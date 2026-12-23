import { z } from "zod";

const { CI_RUN_ID, GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT } = process.env;
export const runId =
  CI_RUN_ID ||
  (GITHUB_RUN_ID && GITHUB_RUN_ATTEMPT
    ? GITHUB_RUN_ID + "-" + GITHUB_RUN_ATTEMPT
    : undefined);

const resultsSchema = z.object({
  runId: z.string().min(1).optional(),
  status: z.enum(["passed", "failed", "timedout", "interrupted"]),
  workers: z.number().int().positive(),
  runnerPeakRssKiB: z.number().nonnegative().optional(),
  tests: z
    .array(
      z.object({
        title: z.string(),
        smoke: z.boolean().optional(),
        attempts: z.array(
          z.enum(["passed", "failed", "timedOut", "skipped", "interrupted"]),
        ),
      }),
    )
    .min(1),
});
export type ProjectResults = z.infer<typeof resultsSchema>;

export function journeyKey(title: string) {
  const [id, name] = title.split(" ");
  if (!id || !/^E2E-\d{2}$/.test(id)) return;
  return { id, key: id + " " + name };
}
export function parseResults(input: unknown, expectedId: string) {
  const results = resultsSchema.parse(input);
  if (!expectedId || results.runId !== expectedId)
    throw new Error("Resultados de outra execução");
  return results;
}
export function projectSummary(input: unknown, expectedId: string) {
  const results = parseResults(input, expectedId);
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
  if (summary.status === "passed" && summary.passed !== summary.total)
    summary.status = "failed";
  return summary;
}

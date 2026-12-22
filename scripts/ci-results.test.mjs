import { expect, it } from "vitest";
import { projectSummary } from "./ci-results.mts";

it("conta casos por projeto sem inflar o total com tentativas e recusa resultado antigo", () => {
  const results = {
    runId: "new",
    status: "failed",
    workers: 4,
    tests: [
      { title: "case", attempts: ["failed", "passed"] },
      { title: "case", attempts: ["passed"] },
      { title: "case", attempts: ["failed"] },
      { title: "case", attempts: [] },
    ],
  };
  expect(projectSummary(results, "new")).toEqual({
    status: "failed",
    workers: 4,
    total: 4,
    passed: 1,
    flaky: 1,
    failed: 1,
    notRun: 1,
  });
  expect(() => projectSummary(results, "old")).toThrow("execução");
});

it("rejeita inventário inválido e não aprova resultado instável", () => {
  const run = { runId: "new", workers: 1, status: "passed", tests: "abc" };
  expect(() => projectSummary(run, "new")).toThrow();
  expect(
    projectSummary(
      { ...run, tests: [{ title: "case", attempts: ["failed", "passed"] }] },
      "new",
    ).status,
  ).toBe("failed");
});

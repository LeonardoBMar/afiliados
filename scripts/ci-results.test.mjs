import { expect, it } from "vitest";
import { projectSummary } from "./ci-results.mts";

it("conta casos por projeto sem inflar o total com tentativas e recusa resultado antigo", () => {
  const results = {
    runId: "new",
    status: "failed",
    workers: 4,
    tests: [
      { attempts: ["failed", "passed"] },
      { attempts: ["passed"] },
      { attempts: ["failed"] },
      { attempts: [] },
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

import { expect, it } from "vitest";
import { journeyReport } from "./journey-report";

it("agrupa por ID da matriz sem confundir códigos locais e associa evidências só à falha", () => {
  const report = journeyReport([
    {
      title: "E2E-10 /modo-guiado [offer-expires-on-exit]",
      status: "failed",
      files: [
        "case/test-failed-1.png",
        "case/trace.zip",
        "case/error-context.md",
      ],
    },
    { title: "E10 outro teste", status: "passed", files: [] },
    { title: "E2E-01 / [available]", status: "passed", files: [] },
    {
      title: "E2E-01 /modo-guiado [single-build]",
      status: "passed",
      files: [],
    },
  ]);
  expect(report.match(/^## E2E-\d+/gm)).toEqual(["## E2E-01", "## E2E-10"]);
  expect(report).toContain("/modo-guiado [single-build]");
  expect(report).toContain("offer-expires-on-exit");
  expect(report).toContain("case/test-failed-1.png");
  expect(report).toContain("case/trace.zip");
  expect(report).not.toContain("outro teste");
  expect(report).not.toContain("error-context");
});

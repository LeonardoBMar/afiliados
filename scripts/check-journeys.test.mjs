import { expect, it } from "vitest";
import { checkJourneys } from "./check-journeys.mjs";

const report = ["01", "03", "09", "10", "11", "12"]
  .map((id) => "## E2E-" + id)
  .join("\r\n");

it("aceita o relatório completo no Windows e no Linux", () => {
  for (const text of [report, report.replaceAll("\r", "")])
    expect(() => checkJourneys(text)).not.toThrow();
});

it("exige cabeçalhos completos, mesmo quando há referências no corpo", () => {
  expect(() =>
    checkJourneys(report.replace("## E2E-12", "## E2E-120\n- E2E-12")),
  ).toThrow("E2E-12");
});

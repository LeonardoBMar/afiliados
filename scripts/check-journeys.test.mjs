import { expect, it } from "vitest";
import { checkJourneys, requiredJourneys } from "./check-journeys.mjs";

const report = [
  "Execução: current",
  ...[
    "01",
    "02",
    "03",
    "04",
    "05",
    "06",
    "07",
    "08",
    "09",
    "10",
    "11",
    "12",
  ].map((id) => "## E2E-" + id),
].join("\r\n");
const tests = requiredJourneys.map((key) => ({
  title: key + " descrição alterada",
  attempts: ["passed"],
}));
const run = { workers: 4, runId: "current", status: "passed", tests };

it("aceita o relatório completo no Windows e no Linux", () => {
  for (const text of [report, report.replaceAll("\r", "")])
    expect(() => checkJourneys(text, run, "current")).not.toThrow();
});
it("exige os dois perfis de estudo no inventário", () => {
  expect(requiredJourneys).toEqual(
    expect.arrayContaining([
      "E2E-02 @home-cotidiano",
      "E2E-02 @home-multitarefa",
    ]),
  );
});

it("exige confirmação e concorrência nas trocas do Guiado", () => {
  expect(requiredJourneys).toEqual(
    expect.arrayContaining([
      "E2E-06 @guided-swap",
      "E2E-07 @guided-purchase",
      "E2E-08 @guided-stale",
    ]),
  );
});
it("exige cabeçalhos completos mesmo com referências no corpo", () => {
  expect(() =>
    checkJourneys(
      report.replace("## E2E-12", "## E2E-120\n- E2E-12"),
      run,
      "current",
    ),
  ).toThrow("E2E-12");
});
it("não substitui um caso por outro do mesmo ID", () => {
  const remaining = tests.filter(
    (test) => !test.title.includes("@budget-limit"),
  );
  expect(() =>
    checkJourneys(report, { ...run, tests: remaining }, "current"),
  ).toThrow("budget-limit");
});
it("distingue duas execuções do mesmo caso de uma nova tentativa", () => {
  expect(() =>
    checkJourneys(report, { ...run, tests: [...tests, tests[0]] }, "current"),
  ).toThrow("duplicado");
});
it.each(
  [
    ["skipped"],
    ["failed"],
    ["timedOut"],
    ["interrupted"],
    ["failed", "passed"],
    [],
  ].map((attempts) => ({ attempts })),
)("rejeita tentativas sem aprovação limpa $attempts", ({ attempts }) => {
  const cases = [{ ...tests[0], attempts }, ...tests.slice(1)];
  expect(() =>
    checkJourneys(report, { ...run, tests: cases }, "current"),
  ).toThrow("budget-limit");
});
it("rejeita execução interrompida mesmo após os casos obrigatórios", () => {
  expect(() =>
    checkJourneys(report, { ...run, status: "interrupted" }, "current"),
  ).toThrow("interrupted");
});
it("rejeita evidência de outra execução ou sem identificador", () => {
  expect(() => checkJourneys(report, run, "old")).toThrow("execução");
  expect(() => checkJourneys(report, run, undefined)).toThrow("execução");
  expect(() =>
    checkJourneys(report.replace("current", "old"), run, "current"),
  ).toThrow("execução");
});
it("exige classificação explícita para novos casos da matriz", () => {
  expect(() =>
    checkJourneys(
      report,
      {
        ...run,
        tests: [...tests, { title: "E2E-01 outro", attempts: ["passed"] }],
      },
      "current",
    ),
  ).toThrow("previsto");
});

it("exige os essenciais distintos nos dois modos locais, inclusive no fallback integral", () => {
  const smoke = [
    ...tests,
    ...Array.from({ length: 19 }, (_, i) => ({
      title: "boundary " + i,
      attempts: ["passed"],
    })),
  ].map((test) => ({ ...test, smoke: true }));
  const check = () =>
    checkJourneys(report, { ...run, tests: smoke }, "current", true);
  expect(check).not.toThrow();
  const duplicate = [...smoke.slice(0, -1), smoke.at(-2)];
  expect(() =>
    checkJourneys(report, { ...run, tests: duplicate }, "current", true),
  ).toThrow(/smoke/);
  smoke[0].smoke = false;
  expect(check).toThrow(/smoke/);
  smoke.push({ title: "extra", attempts: ["passed"], smoke: true });
  expect(check).toThrow(/smoke/);
});

it("exige os bloqueios comerciais do Guiado", () => {
  expect(requiredJourneys).toEqual(
    expect.arrayContaining([
      "E2E-10 @metrics-promotion",
      "E2E-10 @metrics-stock",
      "E2E-10 @metrics-price",
      "E2E-10 @metrics-failure",
    ]),
  );
});

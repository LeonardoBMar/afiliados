import { mkdir, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { journeyKey, runId, type ProjectResults } from "./ci-results.mts";
import type {
  Suite,
  FullResult,
  FullConfig,
  Reporter,
  TestResult,
} from "@playwright/test/reporter";

type Attempt = { title: string; status: TestResult["status"]; files: string[] };

export function journeyReport(attempts: Attempt[]) {
  const groups = new Map<string, string[]>();
  for (const { title, status, files } of attempts) {
    const id = journeyKey(title)?.id;
    if (!id) continue;
    const lines = groups.get(id) ?? [];
    lines.push("- **" + status + "** · " + title.slice(id.length + 1));
    for (const file of files) {
      if (/(?:^|\/)(?:trace\.zip|test-failed-\d+\.png)$/.test(file))
        lines.push("  - `" + file + "`");
    }
    groups.set(id, lines);
  }
  return [...groups.keys()]
    .sort()
    .map((id) => ["## " + id, "", ...(groups.get(id) ?? [])].join("\n"))
    .join("\n\n");
}

export default class JourneyReporter implements Reporter {
  private output = "";
  private suite?: Suite;
  private workers = 0;
  onBegin(config: FullConfig, suite: Suite) {
    this.output = config.projects[0]?.outputDir ?? "";
    this.suite = suite;
    this.workers = config.workers;
  }
  async onEnd({ status }: FullResult) {
    if (!this.output || !this.suite) return;
    const attempts: Attempt[] = [];
    const tests = this.suite.allTests().map(({ title, results, tags }) => {
      for (const result of results) {
        const files = result.attachments.flatMap(({ path }) =>
          path ? [relative(this.output, path).split(sep).join("/")] : [],
        );
        attempts.push({ title, status: result.status, files });
      }
      return {
        title,
        smoke: tags.includes("@smoke"),
        attempts: results.map((result) => result.status),
      };
    });
    if (!attempts.length && status === "passed") return;
    const output: ProjectResults = {
      runId,
      status,
      workers: this.workers,
      runnerPeakRssKiB: process.resourceUsage().maxRSS || undefined,
      tests,
    };
    await mkdir(this.output, { recursive: true });
    await writeFile(
      join(this.output, "results.json"),
      JSON.stringify(output, null, 2) + "\n",
    );
    const report = journeyReport(attempts);
    if (report)
      await writeFile(
        join(this.output, "jornadas.md"),
        (runId ? "Execução: " + runId + "\n\n" : "") + report + "\n",
      );
  }
}

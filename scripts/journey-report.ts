import { mkdir, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import type {
  FullConfig,
  Reporter,
  TestResult,
} from "@playwright/test/reporter";

type Attempt = { title: string; status: TestResult["status"]; files: string[] };

export function journeyReport(attempts: Attempt[]) {
  const groups = new Map<string, string[]>();
  for (const { title, status, files } of attempts) {
    const [id] = title.split(" ");
    if (!id || !/^E2E-\d{2}$/.test(id)) continue;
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
  private attempts: Attempt[] = [];
  onBegin(config: FullConfig) {
    this.output = config.projects[0]?.outputDir ?? "";
  }
  onTestEnd(test: { title: string }, result: TestResult) {
    const files = result.attachments.flatMap(({ path }) =>
      path ? [relative(this.output, path).split(sep).join("/")] : [],
    );
    this.attempts.push({ title: test.title, status: result.status, files });
  }
  async onEnd() {
    if (!this.output) return;
    const report = journeyReport(this.attempts);
    if (!report) return;
    await mkdir(this.output, { recursive: true });
    await writeFile(join(this.output, "jornadas.md"), report + "\n");
  }
}

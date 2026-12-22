import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { it, expect } from "vitest";

it("interrompe o CI no primeiro erro e registra a etapa sem copiar segredos", () => {
  const cwd = mkdtempSync(join(tmpdir(), "ci-local-"));
  try {
    writeFileSync(join(cwd, ".nvmrc"), process.versions.node);
    const npm = join(cwd, "npm.mjs");
    writeFileSync(npm, 'process.exit(process.argv[2]==="ci" ? 0 : 7)');
    const result = spawnSync(
      process.execPath,
      [resolve("scripts/ci-local.mjs")],
      {
        cwd,
        env: {
          PATH: process.env.PATH,
          npm_execpath: npm,
          TEST_SECRET: "private-token",
        },
      },
    );
    expect(result.status, result.stderr.toString()).toBe(7);
    const dir = join(cwd, "build", "ci");
    const files = readdirSync(dir);
    expect(files).toHaveLength(1);
    const raw = readFileSync(join(dir, files[0]), "utf8");
    expect(raw).not.toContain("private-token");
    const metrics = JSON.parse(raw);
    expect(metrics.dirty).toBeNull();
    expect(metrics.tree).toBeNull();
    expect(metrics.status).toBe("failed");
    expect(metrics.steps.map((step) => step.exitCode)).toEqual([0, 7]);
    expect(metrics.durationMs).toBeGreaterThanOrEqual(
      metrics.steps[0].durationMs,
    );
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

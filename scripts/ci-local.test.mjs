import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { once } from "node:events";
import { pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { it, expect } from "vitest";

function simulate(npmCode, preload = "", fast = false) {
  const cwd = mkdtempSync(join(tmpdir(), "ci-local-"));
  try {
    writeFileSync(join(cwd, ".nvmrc"), process.versions.node);
    const npm = join(cwd, "npm.mjs");
    writeFileSync(npm, npmCode);
    mkdirSync(join(cwd, "node_modules/@playwright/test"), { recursive: true });
    writeFileSync(
      join(cwd, "node_modules/@playwright/test/package.json"),
      '{"version":"test"}',
    );
    const entry = join(cwd, "preload.mjs");
    writeFileSync(entry, preload);
    const result = spawnSync(
      process.execPath,
      [
        "--import",
        pathToFileURL(entry).href,
        resolve("scripts/ci-local.mjs"),
        ...(fast ? ["--fast"] : []),
      ],
      {
        cwd,
        env: {
          PATH: process.env.PATH,
          SystemRoot: process.env.SystemRoot,
          npm_execpath: npm,
          TEST_SECRET: "private-token",
        },
        encoding: "utf8",
        timeout: 12000,
      },
    );
    if (result.error) throw result.error;
    const dir = join(cwd, "build", fast ? "ci-fast" : "ci");
    const files = readdirSync(dir);
    expect(files).toHaveLength(1);
    const raw = readFileSync(
      fast ? join(dir, files[0], "metrics.json") : join(dir, files[0]),
      "utf8",
    );
    expect(raw).not.toContain("private-token");
    return {
      result,
      metrics: JSON.parse(raw),
      leftovers: readdirSync(join(cwd, "build")).filter((name) =>
        name.startsWith("canary-"),
      ),
    };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

it("recusa a evidência se o checkout mudar durante a execução", () => {
  const { result, metrics } = simulate(
    `
      import { mkdirSync, writeFileSync } from "node:fs";
      const script = process.argv[3];
      if (script === "ci:journeys") writeFileSync("tracked", "changed");
      if (script === "test:e2e" || script === "test:e2e:dev") {
        const dir = script === "test:e2e" ? "build/playwright" : "build/playwright-dev";
        mkdirSync(dir, { recursive: true });
        writeFileSync(dir + "/results.json", JSON.stringify({
          runId: process.env.CI_RUN_ID, status: "passed", workers: 4,
          tests: [{ title: "case", attempts: ["passed"] }],
        }));
      }
    `,
    `
      import { execFileSync } from "node:child_process";
      import { writeFileSync } from "node:fs";
      function git(...args) { execFileSync("git", args); }
      git("init", "-q");
      writeFileSync(".gitignore", "build/\\nnode_modules/\\n");
      writeFileSync("tracked", "initial");
      git("add", ".");
      git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "base");
      git("update-ref", "refs/remotes/origin/staging", "HEAD");
    `,
  );
  expect(result.status, result.stderr).toBe(0);
  expect(metrics.dirty).toBe(false);
  expect(metrics.base).toBe(metrics.sha);
  expect(metrics.status).toBe("unverified");
}, 15000);

it("interrompe o CI após erro e registra a etapa sem copiar segredos", () => {
  const { result, metrics } = simulate(
    'process.exit(process.argv[2]==="ci" ? 7 : 0)',
  );
  expect(result.status, result.stderr).toBe(7);
  expect(metrics.dirty).toBeNull();
  expect(metrics.tree).toBeNull();
  expect(metrics.status).toBe("failed");
  expect(metrics.steps.map((step) => step.exitCode)).toEqual([7]);
  expect(metrics.durationMs).toBeGreaterThanOrEqual(
    metrics.steps[0].durationMs,
  );
});

it.each(["ci:quality", "prebuild"])(
  "não inicia o build se %s falhar",
  (script) => {
    const { result, metrics } = simulate(
      'if(process.argv[3]==="' + script + '")process.exit(9)',
    );
    expect(result.status, result.stderr).toBe(9);
    expect(metrics.steps.map((step) => step.command).sort()).toEqual([
      "npm ci --prefer-offline",
      "npm run ci:quality",
      "npm run prebuild",
    ]);
  },
);

it.each(["ci:canary", "test:e2e", "test:e2e:dev"])(
  "aguarda os dois ramos e bloqueia as etapas seguintes se %s falhar",
  (failed) => {
    const { result, metrics } = simulate(`
    import { existsSync, mkdirSync, writeFileSync } from "node:fs";
    const script = process.argv[3];
    const fail = script === "${failed}";
    if (script === "ci:quality") writeFileSync("checked", "");
    if (script === "prebuild") writeFileSync("prepared", "");
    if (script === "build:app") {
      if (!existsSync("checked") || !existsSync("prepared")) process.exit(2);
      writeFileSync("compiled", "");
    }
    if ((script === "test:e2e" || script === "ci:canary") && !existsSync("compiled"))
      process.exit(3);
    if (script === "test:e2e") {
      const status = fail ? "failed" : "passed";
      const report = {
        runId: process.env.CI_RUN_ID,
        status, workers: 4,
        tests: [{title: "case", attempts: [status]}],
      };
      mkdirSync("build/playwright", {recursive: true});
      writeFileSync("build/playwright/results.json", JSON.stringify(report));
    }
    if (fail) process.exit(8);
  `);
    expect(result.status, result.stderr).toBe(8);
    expect(metrics.projects.playwright.status).toBe(
      failed === "test:e2e" ? "failed" : "passed",
    );
    const steps = Object.fromEntries(
      metrics.steps.map((step) => [step.command, step]),
    );
    const canary = steps["npm run ci:canary"];
    const prod = steps["npm run test:e2e -- --workers=4"];
    expect(canary.startMs).toBeLessThan(prod.startMs + prod.durationMs);
    expect(prod.startMs).toBeLessThan(canary.startMs + canary.durationMs);
    expect(steps["npm run security:build-check"]).toBeUndefined();
    const development =
      steps["npm run test:e2e:dev -- --workers=4 --fully-parallel"];
    if (failed === "test:e2e:dev") expect(development?.exitCode).toBe(8);
    else expect(development).toBeUndefined();
    expect(metrics.steps).toHaveLength(failed === "test:e2e:dev" ? 8 : 7);
  },
);

it("interrompe descendentes, libera portas e remove somente o canário desta execução", async () => {
  const { result, metrics, leftovers } = simulate(
    `
    import { spawn } from "node:child_process";
    import { mkdirSync, writeFileSync } from "node:fs";
    import { createServer } from "node:net";
    const script = process.argv[3];
    if (process.argv[2] === "run" && script === "ci:canary") {
      mkdirSync("build/canary-other", { recursive:true });
      const workspace = process.env.CI_CANARY_ROOT || "build/canary-abandoned";
      mkdirSync(workspace, { recursive: true });
      writeFileSync(workspace+"/copy.test.ts", "");
    }
    if (process.argv[2]==="run" && (script==="ci:canary" || script==="test:e2e")) {
      spawn(process.execPath, [process.argv[1], "listen", script], {stdio:"inherit",detached:process.platform!=="win32"});
    }
    if (process.argv[2]==="listen") {
      const server=createServer();
      server.listen(0,"127.0.0.1",()=>{
        console.log("port="+server.address().port);
        writeFileSync(script.replaceAll(":","-"), "ready");
      });
      setTimeout(()=>{ console.log("natural exit"); server.close(); },3000);
    }
    `,
    `
    import {existsSync} from "node:fs";
    const timer=setInterval(()=>{
      if(existsSync("ci-canary") && existsSync("test-e2e")){
        clearInterval(timer);
        process.emit("SIGINT");
      }
    },10);
    timer.unref();
    `,
  );
  expect(result.stdout).not.toContain("natural exit");
  expect(leftovers).toEqual(["canary-other"]);
  expect(result.status, result.stderr).toBe(130);
  expect(metrics.status).toBe("failed");
  expect(metrics.steps).toHaveLength(7);
  const ports = [...result.stdout.matchAll(/port=(\d+)/g)];
  expect(ports).toHaveLength(2);
  for (const [, port] of ports) {
    const server = createServer().listen(Number(port), "127.0.0.1");
    await once(server, "listening");
    server.close();
  }
});

it("isola o diagnóstico rápido mesmo com fallback integral e falha na instalação", () => {
  const { metrics, result } = simulate("process.exit(7)", "", true);
  expect(result.status).toBe(7);
  expect(metrics.status).toBe("failed");
  expect(metrics.mode).toBe("local-fast");
  expect(metrics.selection.reason).toContain("integral");
  expect(metrics.selection.grep).toBeUndefined();
});

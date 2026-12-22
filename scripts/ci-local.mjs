import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism, release, totalmem } from "node:os";

const npm = process.env.npm_execpath;
if (!npm) throw new Error("Execute npm run ci:local.");
const node = readFileSync(".nvmrc", "utf8").trim();
if (process.versions.node !== node)
  throw new Error(`Use Node.js ${node} conforme .nvmrc.`);

const start = performance.now();
const runId = randomUUID();
const workers = 4;
const env = {
  ...process.env,
  CI: "true",
  CI_RUN_ID: runId,
  SITE_URL: "https://kurotech.example",
  NEXT_TELEMETRY_DISABLED: "1",
};

function git(...args) {
  const result = spawnSync("git", args, { encoding: "utf8" });
  return result.status === 0 ? result.stdout.trim() : null;
}

const status = git("status", "--porcelain");
const metrics = {
  runId,
  startedAt: new Date().toISOString(),
  mode: "local-full",
  sha: git("rev-parse", "HEAD"),
  base: git("merge-base", "HEAD", "origin/staging"),
  dirty: status === null ? null : Boolean(status),
  tree: git("rev-parse", "HEAD^{tree}"),
  platform: process.platform,
  release: release(),
  arch: process.arch,
  cpus: availableParallelism(),
  memoryBytes: totalmem(),
  node,
  npm:
    process.env.npm_config_user_agent?.match(/^npm\/(\d+\.\d+\.\d+)/)?.[1] ??
    null,
  cache: {
    install: "npm ci --prefer-offline",
    npmDirectory: process.env.npm_config_cache
      ? existsSync(process.env.npm_config_cache)
      : null,
    nextCache: existsSync(".next/cache"),
    tsBuildInfo: existsSync("tsconfig.tsbuildinfo"),
  },
  workers,
  steps: [],
  projects: {},
  status: "failed",
};

function run(...args) {
  const command = "npm " + args.join(" ");
  console.log("> " + command);
  const began = performance.now();
  const result = spawnSync(process.execPath, [npm, ...args], {
    env,
    stdio: "inherit",
  });
  const durationMs = Math.round(performance.now() - began);
  metrics.steps.push({
    command,
    durationMs,
    exitCode: result.status,
    signal: result.signal,
  });
  console.log(`${command} · ${Math.round(durationMs / 1000)}s`);
  if (result.error) throw result.error;
  if (result.status !== 0) {
    process.exitCode = result.status ?? 1;
    throw new Error("Falha em " + command);
  }
}

async function testProject(script, folder) {
  const { projectSummary } = await import("./ci-results.mts");
  const path = "build/" + folder + "/results.json";
  try {
    run("run", script, "--", "--workers=" + workers);
  } finally {
    if (existsSync(path)) {
      const results = JSON.parse(readFileSync(path, "utf8"));
      metrics.projects[folder] = projectSummary(results, runId);
    }
  }
  if (metrics.projects[folder]?.status !== "passed")
    throw new Error("Resultado ausente ou inválido para " + folder);
}

try {
  run("ci", "--prefer-offline");
  run("run", "ci:quality");
  metrics.playwright = JSON.parse(
    readFileSync("node_modules/@playwright/test/package.json", "utf8"),
  ).version;
  run("run", "build");
  run("exec", "--", "playwright", "install", "--only-shell", "chromium");
  await testProject("test:e2e", "playwright");
  run("run", "security:build-check");
  await testProject("test:e2e:dev", "playwright-dev");
  run("run", "ci:journeys");
  metrics.status =
    metrics.sha && metrics.tree && metrics.base && metrics.dirty === false
      ? "passed"
      : "unverified";
  if (metrics.status === "unverified")
    console.warn(
      "Verificações concluídas sem comprovação de checkout limpo para integração.",
    );
} catch (error) {
  console.error(error);
  process.exitCode ??= 1;
} finally {
  metrics.durationMs = Math.round(performance.now() - start);
  metrics.coordinatorPeakRssKiB = process.resourceUsage().maxRSS || null;
  const path = "build/ci/" + runId + ".json";
  mkdirSync("build/ci", { recursive: true });
  writeFileSync(path, JSON.stringify(metrics, null, 2) + "\n");
  console.log("Medições em " + path);
}
if (metrics.status === "passed")
  console.log(
    `CI local aprovado em ${Math.round(metrics.durationMs / 1000)}s.`,
  );

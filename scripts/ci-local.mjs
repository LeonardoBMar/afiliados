import { selectDevelopment } from "./ci-impact.mjs";
import { stopTree } from "./ci-processes.mjs";
import { once } from "node:events";
import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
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
  return result.status === 0 ? result.stdout.trimEnd() : null;
}

function verifiedCheckout({ sha, tree, base, dirty }) {
  return (
    sha &&
    tree &&
    base &&
    dirty === false &&
    git("status", "--porcelain") === "" &&
    git("rev-parse", "HEAD") === sha &&
    git("rev-parse", "HEAD^{tree}") === tree &&
    git("merge-base", "HEAD", "origin/staging") === base
  );
}

function changedFiles(base) {
  if (!base) return null;
  const diff = git("diff", "--no-renames", "--name-only", "-z", base, "--");
  const added = git("ls-files", "--others", "--exclude-standard", "-z");
  if (diff === null || added === null) return null;
  return (diff + added).split("\0").filter(Boolean);
}

const fast = process.argv.includes("--fast");
const output = fast ? "build/ci-fast/" + runId : "build";
const base = git("merge-base", "HEAD", "origin/staging");
const status = git("status", "--porcelain");
const metrics = {
  runId,
  startedAt: new Date().toISOString(),
  mode: fast ? "local-fast" : "local-full",
  selection: fast ? selectDevelopment(changedFiles(base)) : undefined,
  sha: git("rev-parse", "HEAD"),
  base,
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

const children = new Set();
const windows = process.platform === "win32";
let stopping;
function interrupt(code) {
  if (stopping) return;
  process.exitCode = code;
  stopping = Promise.all([...children].map(stopTree));
}
process.on("SIGINT", () => interrupt(130));
process.on("SIGTERM", () => interrupt(143));

async function parallel(first, second) {
  const results = await Promise.allSettled([first, second]);
  const errors = results
    .filter((result) => result.status === "rejected")
    .map((result) => result.reason);
  if (errors.length)
    throw new AggregateError(errors, "Falha na validação paralela");
}

async function run(...args) {
  if (stopping) throw new Error("CI interrompido");
  const command = "npm " + args.join(" ");
  console.log("> " + command);
  const began = performance.now();
  const child = spawn(process.execPath, [npm, ...args], {
    env,
    stdio: "inherit",
    windowsHide: true,
    detached: !windows,
  });
  if (child.pid) children.add(child);
  child.once("close", () => children.delete(child));
  const [exitCode, signal] = await once(child, "close");
  const durationMs = Math.round(performance.now() - began);
  metrics.steps.push({
    command,
    durationMs,
    exitCode,
    signal,
    startMs: Math.round(began - start),
  });
  console.log(`${command} · ${Math.round(durationMs / 1000)}s`);
  if (stopping || exitCode !== 0) {
    process.exitCode ??= exitCode ?? 1;
    throw new Error("Falha em " + command);
  }
}

async function testProject(script, folder) {
  const dir = output + "/" + folder;
  const path = dir + "/results.json";
  const options = fast ? ["--output=" + dir] : [];
  if (folder === "playwright-dev") {
    const grep = metrics.selection?.grep;
    options.push(grep ? "--grep=" + grep : "--fully-parallel");
  }
  try {
    await run("run", script, "--", "--workers=" + workers, ...options);
  } finally {
    if (existsSync(path)) {
      const { projectSummary } = await import("./ci-results.mts");
      const results = JSON.parse(readFileSync(path, "utf8"));
      metrics.projects[folder] = projectSummary(results, runId);
    }
  }
  if (metrics.projects[folder]?.status !== "passed")
    throw new Error("Resultado ausente ou inválido para " + folder);
}

async function verifyProduction() {
  mkdirSync("build", { recursive: true });
  const root = mkdtempSync("build/canary-");
  env.CI_CANARY_ROOT = root;
  try {
    await parallel(
      testProject("test:e2e", "playwright"),
      run("run", "ci:canary"),
    );
  } finally {
    delete env.CI_CANARY_ROOT;
    await stopping;
    rmSync(root, { recursive: true, force: true, maxRetries: 3 });
  }
}

try {
  if (fast)
    console.log(
      "CI rápido sem validade para merge. " + metrics.selection.reason,
    );
  await run("ci", "--prefer-offline");
  await parallel(run("run", "ci:quality"), run("run", "prebuild"));
  metrics.playwright = JSON.parse(
    readFileSync("node_modules/@playwright/test/package.json", "utf8"),
  ).version;
  await run("run", "build:app");
  await run("exec", "--", "playwright", "install", "--only-shell", "chromium");
  await verifyProduction();
  await testProject("test:e2e:dev", "playwright-dev");
  await run("run", "ci:journeys", "--", fast ? "--fast" : "--full");
  metrics.status = fast
    ? "feedback"
    : verifiedCheckout(metrics)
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
  await stopping;
  metrics.durationMs = Math.round(performance.now() - start);
  metrics.coordinatorPeakRssKiB = process.resourceUsage().maxRSS || null;
  const path = fast ? output + "/metrics.json" : "build/ci/" + runId + ".json";
  mkdirSync(fast ? output : "build/ci", { recursive: true });
  writeFileSync(path, JSON.stringify(metrics, null, 2) + "\n");
  console.log("Medições em " + path);
}
if (metrics.status === "feedback")
  console.log("CI rápido concluído sem validade para merge.");
if (metrics.status === "passed")
  console.log(
    `CI local aprovado em ${Math.round(metrics.durationMs / 1000)}s.`,
  );

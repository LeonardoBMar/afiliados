import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const npm = process.env.npm_execpath;
if (!npm) throw new Error("Execute npm run ci:local.");
const node = readFileSync(".nvmrc", "utf8").trim();
if (process.versions.node !== node)
  throw new Error(`Use Node.js ${node} conforme .nvmrc.`);

const env = {
  ...process.env,
  CI: "true",
  SITE_URL: "https://kurotech.example",
  NEXT_TELEMETRY_DISABLED: "1",
};
const start = Date.now();

function run(...args) {
  const command = "npm " + args.join(" ");
  const began = Date.now();
  console.log("> " + command);
  const result = spawnSync(process.execPath, [npm, ...args], {
    env,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  console.log(`${command} · ${Math.round((Date.now() - began) / 1000)}s`);
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run("ci", "--prefer-offline");
run("run", "ci:quality");
run("run", "build");
run("exec", "--", "playwright", "install", "--only-shell", "chromium");
run("run", "test:e2e", "--", "--workers=4");
run("run", "security:build-check");
run("run", "test:e2e:dev", "--", "--workers=4");
run("run", "ci:journeys");
console.log(
  `CI local aprovado em ${Math.round((Date.now() - start) / 1000)}s.`,
);

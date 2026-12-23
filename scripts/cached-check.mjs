import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  globSync,
  readFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
} from "node:fs";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";

export function cacheKey(command, root = process.cwd()) {
  const inputs = [
    "package.json",
    "package-lock.json",
    "node_modules/.package-lock.json",
    "src/styles/**/*.css",
  ];
  if (command === "lint")
    inputs.push(
      "eslint.config.mjs",
      "scripts/**/*.mjs",
      "tsconfig.json",
      "node_modules/{eslint*,@eslint/*,@next/eslint-plugin-next,typescript-eslint}/package.json",
    );
  else if (command === "format:check")
    inputs.push(
      ".prettierignore",
      ".prettierrc.json",
      ".editorconfig",
      ".gitignore",
      "node_modules/prettier*/package.json",
    );
  else throw new Error("Comando de verificação desconhecido");
  const hash = createHash("sha256").update(
    [command, process.version, process.platform, process.arch].join("/"),
  );
  for (const file of globSync(inputs, { cwd: root }).sort()) {
    hash
      .update(file)
      .update("\0")
      .update(readFileSync(join(root, file)))
      .update("\0");
  }
  return hash.digest("hex");
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const npm = process.env.npm_execpath;
  if (!npm) throw new Error("Execute o comando pelo npm.");
  const command = process.argv[2];
  const key = cacheKey(command);
  const dir = join("node_modules", ".cache", "kurotech");
  mkdirSync(dir, { recursive: true });
  const snapshot = join(dir, key);
  const work = mkdtempSync(join(dir, "run-"));
  const cache = join(work, "cache");
  try {
    if (existsSync(snapshot)) copyFileSync(snapshot, cache);
    const result = spawnSync(
      process.execPath,
      [
        npm,
        "run",
        command,
        "--",
        "--cache",
        "--cache-strategy",
        "content",
        "--cache-location",
        cache,
      ],
      { stdio: "inherit" },
    );
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
    if (result.status === 0 && existsSync(cache)) renameSync(cache, snapshot);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

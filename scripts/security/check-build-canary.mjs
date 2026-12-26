import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmdirSync,
  rmSync,
} from "node:fs";
import path from "node:path";
import { CANARY_SECRETS } from "./check-schema.mjs";
import { walkFiles } from "./check-server-only.mjs";

const STRIPPED_ENV_KEYS = new Set([
  "VERCEL",
  "NODE_ENV",
  "SITE_URL",
  "DATABASE_CA_PEM",
  ...Object.keys(CANARY_SECRETS),
]);

const WORKSPACE_ENTRIES = [
  "src",
  "package.json",
  "tsconfig.json",
  "next.config.ts",
];

export function buildCanaryEnv(
  sourceEnv = process.env,
  platform = process.platform,
) {
  const baseEnv = Object.fromEntries(
    Object.entries(sourceEnv).filter(([key]) => {
      const name = platform === "win32" ? key.toUpperCase() : key;
      return !name.startsWith("NEXT_PUBLIC_") && !STRIPPED_ENV_KEYS.has(name);
    }),
  );
  baseEnv.NODE_ENV = "production";
  baseEnv.SITE_URL = "https://kurotech.example";
  return baseEnv;
}

export function scanCanaryLeaks(files) {
  const secretEntries = [
    ...Object.entries(CANARY_SECRETS),
    ["senha de DATABASE_URL", new URL(CANARY_SECRETS.DATABASE_URL).password],
    [
      "senha de MIGRATION_DATABASE_URL",
      new URL(CANARY_SECRETS.MIGRATION_DATABASE_URL).password,
    ],
  ];
  const leaks = [];
  for (const { file, content } of files) {
    for (const [key, secret] of secretEntries) {
      if (content.includes(secret)) leaks.push(`${key} vazou em ${file}`);
    }
  }
  return leaks;
}

function runNextBuild(workspace, nextBin, env) {
  const result = spawnSync(process.execPath, [nextBin, "build"], {
    cwd: workspace,
    env,
    encoding: "utf8",
  });
  if (result.error) throw result.error;
  return result;
}

function assertRejectedPublicBuild(workspace, nextBin, baseEnv) {
  const rejectedBuild = runNextBuild(workspace, nextBin, {
    ...baseEnv,
    NEXT_PUBLIC_CANARY_LEAK: "kurotech-canary-public-leak-1a2b",
  });
  assert.notEqual(
    rejectedBuild.status,
    0,
    "Build deveria falhar quando existe NEXT_PUBLIC_ não declarada.",
  );
  assert.match(
    `${rejectedBuild.stdout}\n${rejectedBuild.stderr}`,
    /Variável pública não declarada no schema: NEXT_PUBLIC_CANARY_LEAK/,
    "Falha do build deveria apontar a variável pública não declarada.",
  );
}

function checkCanaryArtifacts(workspace) {
  const nextBin = path.resolve("node_modules/next/dist/bin/next");
  assert.ok(existsSync(nextBin), "Binário do Next.js não encontrado.");

  const baseEnv = buildCanaryEnv();
  assertRejectedPublicBuild(workspace, nextBin, baseEnv);

  const canaryBuild = runNextBuild(workspace, nextBin, {
    ...baseEnv,
    ...CANARY_SECRETS,
  });
  assert.equal(
    canaryBuild.status,
    0,
    `Build canário falhou:\n${canaryBuild.stdout}\n${canaryBuild.stderr}`,
  );

  const staticFiles = walkFiles(path.join(workspace, ".next", "static"));
  const serverAppFiles = walkFiles(
    path.join(workspace, ".next", "server", "app"),
  );
  assert.ok(
    staticFiles.length > 0,
    "Nenhum bundle público encontrado em .next/static.",
  );
  assert.ok(
    serverAppFiles.length > 0,
    "Nenhum artefato de página encontrado em .next/server/app.",
  );

  const filesToScan = [...staticFiles, ...serverAppFiles];
  const leaks = scanCanaryLeaks(
    filesToScan.map((file) => ({ file, content: readFileSync(file, "utf8") })),
  );
  assert.deepEqual(
    leaks,
    [],
    `Valores canário encontrados nos artefatos do build:\n${leaks.join("\n")}`,
  );
  console.log(
    `Build canário verificado: ${filesToScan.length} artefatos públicos e HTML/RSC sem vazamento de segredos.`,
  );
}

function cleanupCanaryParent(createdParent) {
  if (!createdParent) return;
  try {
    rmdirSync(createdParent);
  } catch (error) {
    if (error.code !== "ENOTEMPTY" && error.code !== "ENOENT") throw error;
  }
}

export function runCanaryBuildCheck(parent = "build") {
  // O Next também gera next-env.d.ts e pode atualizar tsconfig.json.
  // Isole todo o projeto de teste, compartilhando só as dependências do diretório pai.
  const createdParent = mkdirSync(parent, { recursive: true });
  const workspace = mkdtempSync(path.resolve(parent, "canary-"));
  try {
    for (const entry of WORKSPACE_ENTRIES) {
      cpSync(entry, path.join(workspace, entry), { recursive: true });
    }
    if (existsSync("public")) {
      cpSync("public", path.join(workspace, "public"), { recursive: true });
    }
    checkCanaryArtifacts(workspace);
  } finally {
    rmSync(workspace, { recursive: true, force: true, maxRetries: 3 });
    cleanupCanaryParent(createdParent);
  }
}

if (import.meta.main) runCanaryBuildCheck(process.env.CI_CANARY_ROOT);

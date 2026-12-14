import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmdirSync,
  rmSync,
} from "node:fs";
import path from "node:path";
import { ESLint } from "eslint";
import ts from "typescript";
import { validateEnv } from "../src/lib/env/schema.ts";

const CANARY_SECRETS = {
  KUROTECH_CANARY_SECRET: "kurotech-canary-secret-9f4e2a1b7c8d",
  DATABASE_URL:
    "postgresql://canary:kurotech-canary-db-7b3d9e1a@127.0.0.1:5432/canary",
  SUPABASE_SERVICE_ROLE_KEY: "kurotech-canary-service-role-5c8a2f4e",
};

function walkFiles(dir) {
  if (!existsSync(dir)) return [];
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(fullPath));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

function checkSchemaContract() {
  const valid = validateEnv(
    {
      NODE_ENV: "production",
      SITE_URL: "https://kurotech.com.br/",
      ...CANARY_SECRETS,
    },
    { isServer: true },
  );
  assert.equal(valid.SITE_URL, "https://kurotech.com.br");
  assert.deepEqual(
    Object.keys(valid),
    ["SITE_URL"],
    "Variáveis privadas não declaradas não podem aparecer no objeto env.",
  );

  for (const invalidUrl of [
    undefined,
    "",
    "https://kurotech.com.br/caminho",
    "https://kurotech.com.br/?utm=1",
    "https://user:pass@kurotech.com.br",
    "ftp://kurotech.com.br",
    "nao-e-url",
    "https://example.com\u0000",
    "https://foo:",
    "https://foo:/",
  ]) {
    assert.throws(
      () => validateEnv({ NODE_ENV: "production", SITE_URL: invalidUrl }),
      /Variáveis ausentes ou inválidas/,
      `SITE_URL inválido deveria falhar: ${String(invalidUrl)}`,
    );
  }

  assert.throws(
    () =>
      validateEnv({
        NODE_ENV: "production",
        SITE_URL: "https://kurotech.com.br",
        NEXT_PUBLIC_CANARY_LEAK: "segredo-publico",
      }),
    /Variável pública não declarada no schema: NEXT_PUBLIC_CANARY_LEAK/,
  );

  assert.throws(
    () =>
      validateEnv({
        NODE_ENV: "production",
        SITE_URL: "https://kurotech.com.br",
        NEXT_PUBLIC_VERCEL_URL: "kurotech.vercel.app",
      }),
    /Variável pública não declarada no schema: NEXT_PUBLIC_VERCEL_URL/,
  );

  const vercelValid = validateEnv(
    {
      NODE_ENV: "production",
      SITE_URL: "https://kurotech.com.br",
      VERCEL: "1",
      NEXT_PUBLIC_VERCEL_URL: "kurotech.vercel.app",
    },
    { isServer: true },
  );
  assert.equal(vercelValid.SITE_URL, "https://kurotech.com.br");

  const clientSideEnv = validateEnv(
    {
      NODE_ENV: "production",
      SITE_URL: "https://kurotech.com.br",
    },
    { isServer: false },
  );
  assert.throws(
    () => clientSideEnv.SITE_URL,
    /Tentativa de acessar variável privada do servidor no cliente: SITE_URL/,
  );
}

async function checkEslintEnvGuards() {
  const eslint = new ESLint();
  const blockedCases = [
    {
      name: "acesso direto a process.env",
      filePath: "src/app/security-probe.ts",
      code: "export const secret = process.env.KUROTECH_CANARY_SECRET;\n",
    },
    {
      name: "acesso computado process['env']",
      filePath: "src/app/security-probe.ts",
      code: 'export const secret = process["env"].KUROTECH_CANARY_SECRET;\n',
    },
    {
      name: "desestruturação de process",
      filePath: "src/app/security-probe.ts",
      code: "const { env } = process;\nexport const secret = env.KUROTECH_CANARY_SECRET;\n",
    },
    {
      name: "import default de node:process",
      filePath: "src/app/security-probe.ts",
      code: 'import proc from "node:process";\nexport const secret = proc.env.KUROTECH_CANARY_SECRET;\n',
    },
    {
      name: "import nomeado de node:process",
      filePath: "src/app/security-probe.ts",
      code: 'import { env } from "node:process";\nexport const secret = env.KUROTECH_CANARY_SECRET;\n',
    },
    {
      name: "import de process sem prefixo node:",
      filePath: "src/app/security-probe.ts",
      code: 'import proc from "process";\nexport const secret = proc.env.KUROTECH_CANARY_SECRET;\n',
    },
    {
      name: "acesso via globalThis.process.env",
      filePath: "src/app/security-probe.ts",
      code: "export const secret = globalThis.process.env.KUROTECH_CANARY_SECRET;\n",
    },
    {
      name: "acesso via global.process.env",
      filePath: "src/app/security-probe.ts",
      code: "export const secret = global.process.env.KUROTECH_CANARY_SECRET;\n",
    },
    {
      name: "acesso via window.process",
      filePath: "src/app/security-probe.ts",
      code: "export const proc = (window as unknown as { process: unknown }).process;\n",
    },
    {
      name: "acesso via self.process",
      filePath: "src/app/security-probe.ts",
      code: "export const proc = (self as unknown as { process: unknown }).process;\n",
    },
    {
      name: "acesso computado globalThis['process']",
      filePath: "src/app/security-probe.ts",
      code: 'export const proc = globalThis["process"];\n',
    },
    {
      name: "acesso por template literal globalThis[`process`]",
      filePath: "src/app/security-probe.ts",
      code: "export const proc = globalThis[`process`];\n",
    },
    {
      name: "desestruturação de globalThis.process",
      filePath: "src/app/security-probe.ts",
      code: "const { process: proc } = globalThis;\nexport const secret = proc.env.KUROTECH_CANARY_SECRET;\n",
    },
    {
      name: "alias de globalThis acessando .process.env",
      filePath: "src/app/security-probe.ts",
      code: "const root = globalThis;\nexport const secret = root.process.env.KUROTECH_CANARY_SECRET;\n",
    },
    {
      name: "Reflect.get em globalThis",
      filePath: "src/app/security-probe.ts",
      code: 'export const proc = Reflect.get(globalThis, "process");\n',
    },
    {
      name: "import dinâmico de node:process",
      filePath: "src/app/security-probe.ts",
      code: 'export async function load() {\n  return import("node:process");\n}\n',
    },
    {
      name: "require de node:process",
      filePath: "src/app/security-probe.ts",
      code: 'export const proc = require("node:process");\n',
    },
    {
      name: "import de node:module",
      filePath: "src/app/security-probe.ts",
      code: 'import { createRequire } from "node:module";\nexport const req = createRequire;\n',
    },
    {
      name: "import direto de @/lib/env/schema fora do server.ts",
      filePath: "src/app/security-probe.ts",
      code: 'import { validateEnv } from "@/lib/env/schema";\nexport const fn = validateEnv;\n',
    },
    {
      name: "import relativo ./schema dentro de src/lib/env",
      filePath: "src/lib/env/client-probe.ts",
      code: 'import { validateEnv } from "./schema";\nexport const fn = validateEnv;\n',
    },
    {
      name: "primitiva UI importando @/lib/env/server",
      filePath: "src/components/ui/security-probe.tsx",
      code: 'import { env } from "@/lib/env/server";\nexport const url = env.SITE_URL;\n',
    },
    {
      name: "primitiva UI importando DAL",
      filePath: "src/components/ui/security-probe.tsx",
      code: 'import { getOffers } from "@/features/catalog/dal";\nexport const fn = getOffers;\n',
    },
  ];

  for (const [filePath, code] of [
    ...[
      "@/lib/env/server.ts",
      "../../lib/env/server",
      "@/server",
      "server-only",
      "@/features/x/dal/queries",
    ].flatMap((specifier) =>
      [
        `import "${specifier}"`,
        `export const module = import("${specifier}")`,
        `export const module = import(\`${specifier}\`)`,
      ].map((code) => ["src/components/ui/security-probe.tsx", code]),
    ),
    ["src/app/security-probe.cts", "export const value = process.env"],
    ["src/app/security-probe.cjs", 'module.exports = require("node:process")'],
    ["src/lib/env/sub/security-probe.ts", 'import "../schema"'],
    [
      "src/lib/env/security-probe.ts",
      'export const value = import("./schema")',
    ],
    [
      "src/app/security-probe.ts",
      "export const value = import(`@/lib/env/schema`)",
    ],
    [
      "src/app/security-probe.ts",
      "export const { process: proc } = globalThis as typeof globalThis",
    ],
    [
      "src/app/security-probe.ts",
      "export const value = Reflect.get(globalThis, `process`)",
    ],
  ]) {
    blockedCases.push({ name: code, filePath, code });
  }

  for (const testCase of blockedCases) {
    const [result] = await eslint.lintText(testCase.code, {
      filePath: testCase.filePath,
    });
    const errors = result.messages.filter((message) => message.severity === 2);
    assert.ok(
      errors.some(({ ruleId }) => ruleId?.startsWith("no-restricted-")),
      `ESLint deveria bloquear: ${testCase.name} (${testCase.filePath})`,
    );
  }

  const [allowedResult] = await eslint.lintText(
    'import { env } from "@/lib/env/server";\nexport const origin = env.SITE_URL;\n',
    { filePath: "src/app/security-probe.ts" },
  );
  assert.equal(
    allowedResult.errorCount + allowedResult.warningCount,
    0,
    "Importação legítima de @/lib/env/server deveria passar no ESLint.",
  );
}

function checkServerOnlyBoundaries() {
  const srcFiles = walkFiles("src").filter((file) =>
    /\.[cm]?[jt]sx?$/.test(file),
  );
  const protectedFiles = srcFiles.filter((file) => {
    const normalized = file.replaceAll("\\", "/");
    return (
      normalized === "src/lib/env/server.ts" ||
      normalized.startsWith("src/server/") ||
      /^src\/features\/.+\/dal(?:\/|\.)/.test(normalized)
    );
  });

  assert.ok(
    protectedFiles.some(
      (file) => file.replaceAll("\\", "/") === "src/lib/env/server.ts",
    ),
    "src/lib/env/server.ts precisa existir na verificação de fronteira.",
  );

  for (const file of protectedFiles) {
    const source = readFileSync(file, "utf8");
    const syntax = ts.createSourceFile(file, source, ts.ScriptTarget.Latest);
    assert.ok(
      syntax.statements.some(
        (statement) =>
          ts.isImportDeclaration(statement) &&
          !statement.importClause &&
          ts.isStringLiteral(statement.moduleSpecifier) &&
          statement.moduleSpecifier.text === "server-only",
      ),
      `Módulo exclusivo do servidor precisa declarar import "server-only": ${file}`,
    );
  }
}

function runCanaryBuildCheck() {
  // O Next também gera next-env.d.ts e pode atualizar tsconfig.json.
  // Isole todo o projeto de teste, compartilhando só as dependências do diretório pai.
  const createdParent = mkdirSync("build", { recursive: true });
  const workspace = mkdtempSync(path.resolve("build", "canary-"));
  try {
    for (const entry of [
      "src",
      "package.json",
      "tsconfig.json",
      "next.config.ts",
    ]) {
      cpSync(entry, path.join(workspace, entry), { recursive: true });
    }
    if (existsSync("public")) {
      cpSync("public", path.join(workspace, "public"), { recursive: true });
    }
    checkCanaryArtifacts(workspace);
  } finally {
    rmSync(workspace, { recursive: true, force: true, maxRetries: 3 });
    if (createdParent) {
      try {
        rmdirSync(createdParent);
      } catch (error) {
        if (error.code !== "ENOTEMPTY" && error.code !== "ENOENT") throw error;
      }
    }
  }
}

function checkCanaryArtifacts(workspace) {
  const nextBin = path.resolve("node_modules/next/dist/bin/next");
  assert.ok(existsSync(nextBin), "Binário do Next.js não encontrado.");

  const baseEnv = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => {
      const name = process.platform === "win32" ? key.toUpperCase() : key;
      return (
        !name.startsWith("NEXT_PUBLIC_") &&
        ![
          "VERCEL",
          "NODE_ENV",
          "SITE_URL",
          ...Object.keys(CANARY_SECRETS),
        ].includes(name)
      );
    }),
  );
  baseEnv.NODE_ENV = "production";
  baseEnv.SITE_URL = "https://kurotech.example";

  const rejectedBuild = spawnSync(process.execPath, [nextBin, "build"], {
    cwd: workspace,
    env: {
      ...baseEnv,
      NEXT_PUBLIC_CANARY_LEAK: "kurotech-canary-public-leak-1a2b",
    },
    encoding: "utf8",
  });
  if (rejectedBuild.error) throw rejectedBuild.error;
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

  const canaryBuild = spawnSync(process.execPath, [nextBin, "build"], {
    cwd: workspace,
    env: {
      ...baseEnv,
      ...CANARY_SECRETS,
    },
    encoding: "utf8",
  });
  if (canaryBuild.error) throw canaryBuild.error;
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

  const secretEntries = [
    ...Object.entries(CANARY_SECRETS),
    ["senha de DATABASE_URL", new URL(CANARY_SECRETS.DATABASE_URL).password],
  ];
  const filesToScan = [...staticFiles, ...serverAppFiles];
  const leaks = [];
  for (const file of filesToScan) {
    const content = readFileSync(file, "utf8");
    for (const [key, secret] of secretEntries) {
      if (content.includes(secret)) {
        leaks.push(`${key} vazou em ${file}`);
      }
    }
  }

  assert.deepEqual(
    leaks,
    [],
    `Valores canário encontrados nos artefatos do build:\n${leaks.join("\n")}`,
  );
  console.log(
    `Build canário verificado: ${filesToScan.length} artefatos públicos e HTML/RSC sem vazamento de segredos.`,
  );
}

checkSchemaContract();
await checkEslintEnvGuards();
checkServerOnlyBoundaries();

if (process.argv.includes("--build-canary")) {
  runCanaryBuildCheck();
}

console.log(
  "Segurança de ambiente verificada: schema, regras do ESLint e fronteiras server-only.",
);

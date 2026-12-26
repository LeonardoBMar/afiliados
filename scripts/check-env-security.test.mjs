import { spawnSync } from "node:child_process";
import {
  symlinkSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { validateEnv } from "../src/lib/env/schema.ts";
import {
  buildCanaryEnv,
  scanCanaryLeaks,
} from "./security/check-build-canary.mjs";
import { buildBlockedCases } from "./security/check-eslint-guards.mjs";
import {
  CANARY_SECRETS,
  checkSchemaContract,
} from "./security/check-schema.mjs";
import { checkServerOnlyBoundaries } from "./security/check-server-only.mjs";

function withTempProject(files, run) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "kurotech-security-test-"));
  try {
    for (const [relativePath, content] of Object.entries(files)) {
      const target = path.join(dir, relativePath);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, content, "utf8");
    }
    return run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe("verificação de segurança de ambiente (caracterização)", () => {
  it("permite a simulação sem banco e rejeita URLs inválidas sem expor valores", () => {
    const base = {
      SITE_URL: "https://kurotech.example",
      DATABASE_APP_ROLE: "user",
      DATABASE_MIGRATION_ROLE: "migrator",
    };
    expect(validateEnv(base).DATABASE_URL).toBeUndefined();
    for (const value of [
      "https://user:marker@localhost/db",
      "postgresql:///db",
      "postgresql://user:marker@localhost",
      "postgresql://user:marker@localhost:0/db",
      "postgresql://user:marker%ZZ@localhost/db",
      "postgresql://user:marker%FF@localhost/db",
      "postgres://user:marker@localhost/db?host=outro",
    ]) {
      expect(() => validateEnv({ ...base, DATABASE_URL: value })).toThrow(
        /^Variáveis ausentes ou inválidas: DATABASE_URL: URL PostgreSQL inválida\.$/,
      );
    }
  });

  it("valida o contrato do schema de ambiente sem erros", () => {
    expect(() => checkSchemaContract()).not.toThrow();
  });

  it("aprova as fronteiras server-only do projeto atual e rejeita omissões", () => {
    expect(() => checkServerOnlyBoundaries()).not.toThrow();

    withTempProject(
      {
        "src/lib/env/server.ts":
          'import "server-only";\nexport const ok = 1;\n',
        "src/features/demo/dal.ts": "export const leak = 1;\n",
      },
      (dir) => {
        expect(() => checkServerOnlyBoundaries(dir)).toThrow(
          /precisa declarar import "server-only"/,
        );
      },
    );

    withTempProject(
      {
        "src/server/index.ts": 'import "server-only";\nexport const ok = 1;\n',
      },
      (dir) => {
        expect(() => checkServerOnlyBoundaries(dir)).toThrow(
          /src\/lib\/env\/server\.ts precisa existir/,
        );
      },
    );
  });

  it("monta o ambiente do build canário removendo NEXT_PUBLIC_ e segredos", () => {
    const env = buildCanaryEnv(
      {
        PATH: "/usr/bin",
        next_public_leak: "publico",
        NEXT_PUBLIC_OTHER: "outro",
        vercel: "1",
        database_url: "secret",
        migration_database_url: "secret",
        database_app_role: "app",
        database_migration_role: "owner",
        database_ca_pem: "pem",
        SITE_URL: "https://original.example",
        NODE_ENV: "development",
      },
      "win32",
    );
    expect(env).toEqual({
      PATH: "/usr/bin",
      NODE_ENV: "production",
      SITE_URL: "https://kurotech.example",
    });
  });

  it("detecta vazamento de segredos canário e das senhas de banco", () => {
    const clean = scanCanaryLeaks([
      { file: "a.js", content: "console.log('ok')" },
    ]);
    expect(clean).toEqual([]);

    const dbPassword = new URL(CANARY_SECRETS.DATABASE_URL).password;
    const migrationPassword = new URL(CANARY_SECRETS.MIGRATION_DATABASE_URL)
      .password;
    const leaks = scanCanaryLeaks([
      {
        file: "bundle.js",
        content: `token=${CANARY_SECRETS.KUROTECH_CANARY_SECRET};pw=${dbPassword};m=${migrationPassword}`,
      },
    ]);
    expect(leaks).toEqual([
      "KUROTECH_CANARY_SECRET vazou em bundle.js",
      "senha de DATABASE_URL vazou em bundle.js",
      "senha de MIGRATION_DATABASE_URL vazou em bundle.js",
    ]);
  });

  it("mantém a cobertura dos casos de bloqueio do ESLint para env e fronteiras UI", () => {
    const cases = buildBlockedCases();
    expect(cases.length).toBeGreaterThanOrEqual(40);
    expect(
      cases.some(
        (item) => item.filePath === "src/components/ui/security-probe.tsx",
      ),
    ).toBe(true);
    expect(
      cases.some((item) => item.filePath === "src/lib/env/client-probe.ts"),
    ).toBe(true);
  });
});

it("executa as verificações pela CLI mesmo com link para o diretório de scripts", () => {
  withTempProject({}, (dir) => {
    const link = path.join(dir, "scripts");
    symlinkSync(
      path.resolve("scripts"),
      link,
      process.platform === "win32" ? "junction" : "dir",
    );
    const result = spawnSync(
      process.execPath,
      [path.join(link, "check-env-security.mjs")],
      { encoding: "utf8" },
    );
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("Segurança de ambiente verificada");
  });
}, 30000);

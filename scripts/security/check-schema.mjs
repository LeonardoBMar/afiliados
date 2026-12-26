import assert from "node:assert/strict";
import { validateEnv } from "../../src/lib/env/schema.ts";

export const CANARY_SECRETS = {
  DATABASE_APP_ROLE: "probe_runtime_2bc3",
  DATABASE_MIGRATION_ROLE: "probe_migration_3ad4",
  KUROTECH_CANARY_SECRET: "kurotech-canary-secret-9f4e2a1b7c8d",
  DATABASE_URL:
    "postgresql://probe_runtime_2bc3:kurotech-canary-db-7b3d9e1a@127.0.0.1:5432/canary",
  MIGRATION_DATABASE_URL:
    "postgresql://probe_migration_3ad4:canary-only-migration@127.0.0.1:5432/canary",
  SUPABASE_SERVICE_ROLE_KEY: "kurotech-canary-service-role-5c8a2f4e",
};

const INVALID_SITE_URLS = [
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
];

function checkValidAndInvalidSiteUrls() {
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
    ["SITE_URL", "DATABASE_URL", "DATABASE_CA_PEM"],
    "Variáveis privadas não declaradas não podem aparecer no objeto env.",
  );
  assert.equal(valid.DATABASE_URL, CANARY_SECRETS.DATABASE_URL);

  for (const invalidUrl of INVALID_SITE_URLS) {
    assert.throws(
      () => validateEnv({ NODE_ENV: "production", SITE_URL: invalidUrl }),
      /Variáveis ausentes ou inválidas/,
      `SITE_URL inválido deveria falhar: ${String(invalidUrl)}`,
    );
  }
}

function checkPublicAndClientIsolation() {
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
      ...CANARY_SECRETS,
    },
    { isServer: false },
  );
  assert.throws(
    () => clientSideEnv.SITE_URL,
    /Tentativa de acessar variável privada do servidor no cliente: SITE_URL/,
  );
  assert.throws(() => clientSideEnv.DATABASE_URL, /privada.*DATABASE_URL/);
}

export function checkSchemaContract() {
  checkValidAndInvalidSiteUrls();
  checkPublicAndClientIsolation();
}

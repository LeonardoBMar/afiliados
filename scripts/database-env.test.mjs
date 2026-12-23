import { rootCertificates } from "node:tls";
import { expect, it } from "vitest";
import { validateEnv } from "../src/lib/env/schema.ts";

const roles = {
  DATABASE_APP_ROLE: "reader",
  DATABASE_MIGRATION_ROLE: "builder",
};
const base = { SITE_URL: "https://site.example", ...roles };
const pool = "aws-0-example.pooler.supabase.com";
const endpoint = `postgres://reader.ref:marker@${pool}:6543/postgres`;
const secure = `${endpoint}?sslmode=verify-full`;

it.each([
  endpoint,
  `${endpoint}?sslmode=disable`,
  `${endpoint}?sslmode=require`,
  `${secure}&sslmode=disable`,
  secure.replace("reader.ref", "postgres.ref"),
  secure.replace("reader.ref", "builder.ref"),
  secure.replace("reader.ref", "reader"),
  secure.replace(pool, "unrelated.invalid"),
  secure.replace("6543", "1234"),
])("recusa destino, TLS ou usuário indevido sem expor a URI (%#)", (url) => {
  expect(() => validateEnv({ ...base, DATABASE_URL: url })).toThrow(
    /^Variáveis ausentes ou inválidas: DATABASE_URL: URL PostgreSQL inválida\.$/,
  );
});

it.each([
  { DATABASE_APP_ROLE: undefined },
  { DATABASE_MIGRATION_ROLE: "reader" },
  { DATABASE_MIGRATION_ROLE: "postgres" },
  {
    DATABASE_APP_ROLE: "postgres",
    DATABASE_URL: secure.replace("reader.ref", "postgres.ref"),
  },
  { DATABASE_CA_PEM: "invalid-marker" },
  {
    DATABASE_CA_PEM:
      "-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----",
  },
])("exige papéis distintos e rejeita CA inválida (%#)", (overrides) => {
  expect(() =>
    validateEnv({ ...base, DATABASE_URL: secure, ...overrides }),
  ).toThrow(/^Variáveis ausentes ou inválidas: DATABASE_/);
});

it("aceita CA pública em PEM e mantém o certificado no servidor", () => {
  const values = {
    ...base,
    DATABASE_URL: secure,
    DATABASE_CA_PEM: rootCertificates[0],
  };
  expect(validateEnv(values).DATABASE_CA_PEM).toBe(rootCertificates[0]);
  expect(
    () => validateEnv(values, { isServer: false }).DATABASE_CA_PEM,
  ).toThrow(/privada/);
});

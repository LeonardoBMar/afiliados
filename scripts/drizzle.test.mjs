import { rootCertificates } from "node:tls";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import config from "../drizzle.config.ts";

beforeEach(() => {
  vi.stubEnv("DATABASE_URL", undefined);
  vi.stubEnv("DATABASE_CA_PEM", undefined);
  vi.stubEnv("DATABASE_APP_ROLE", "app");
  vi.stubEnv("DATABASE_MIGRATION_ROLE", "owner");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it("configura o gerador para PostgreSQL sem fornecer conexão", () => {
  expect(config.dialect).toBe("postgresql");
  expect(config).not.toHaveProperty("dbCredentials");
});

it.each([
  undefined,
  "postgres://app:marker@127.0.0.1/db",
  "postgres://app:other@localhost/db",
  "postgres://%61pp:other@localhost/db",
  "postgres://owner:marker%ZZ@localhost/db",
  "postgres://owner:marker@example.invalid/db",
  "postgres://owner:marker@db.ref.supabase.co:5432/db?sslmode=verify-full",
  "postgres://owner:marker@localhost/db?host=example.invalid",
])(
  "recusa conexão de migração ausente, inválida, compartilhada ou externa (%#)",
  async (url) => {
    vi.stubEnv("DATABASE_URL", "postgres://app:marker@127.0.0.1/db");
    vi.stubEnv("MIGRATION_DATABASE_URL", url);
    await expect(import("../drizzle.local.config.ts")).rejects.toThrow(
      /^Configure MIGRATION_DATABASE_URL para um banco local com papel próprio\.$/,
    );
  },
);

it("usa a conexão local de migração e a mesma pasta do gerador", async () => {
  vi.stubEnv("DATABASE_URL", undefined);
  const url = "postgresql://owner:marker%25%40@127.0.0.1:54322/db";
  vi.stubEnv("MIGRATION_DATABASE_URL", url);
  const { default: local } = await import("../drizzle.local.config.ts");
  expect(local.dbCredentials).toEqual({ url });
  expect(local.out).toBe(config.out);
});

const direct =
  "postgresql://owner:marker%40@db.ref.supabase.co:5432/postgres?sslmode=verify-full";

it.each([
  undefined,
  direct.replace("owner", "app"),
  direct.replace("owner", "postgres"),
  direct.replace("verify-full", "require"),
  direct.replace("5432", "6543"),
  direct.replace("/postgres?", "/invalid%ZZ?"),
  direct.replace("db.ref.supabase.co", "localhost"),
  direct.replace("db.ref.supabase.co", "example.invalid"),
])("recusa migração Supabase sem destino e papel válidos (%#)", async (url) => {
  vi.stubEnv("MIGRATION_DATABASE_URL", url);
  await expect(import("../drizzle.supabase.config.ts")).rejects.toThrow(
    /^Configuração de migração do Supabase inválida\.$/,
  );
});

it("recusa o mesmo papel via pooler e conexão direta", async () => {
  vi.stubEnv("MIGRATION_DATABASE_URL", direct);
  vi.stubEnv(
    "DATABASE_URL",
    "postgres://owner.ref:marker@aws-0-example.pooler.supabase.com:6543/postgres?sslmode=verify-full",
  );
  await expect(import("../drizzle.supabase.config.ts")).rejects.toThrow(
    /^Configuração de migração do Supabase inválida\.$/,
  );
});

it.each([
  [direct, "owner", "db.ref.supabase.co"],
  [
    "postgres://owner.ref:marker%40@aws-0-example.pooler.supabase.com:5432/postgres?sslmode=verify-full",
    "owner.ref",
    "aws-0-example.pooler.supabase.com",
  ],
])(
  "configura TLS para migração direta ou por sessão (%#)",
  async (url, user, host) => {
    vi.stubEnv("DATABASE_URL", undefined);
    vi.stubEnv("DATABASE_CA_PEM", rootCertificates[0]);
    vi.stubEnv("MIGRATION_DATABASE_URL", url);
    const { default: remote } = await import("../drizzle.supabase.config.ts");
    expect(remote.dbCredentials).toEqual({
      host,
      user,
      port: 5432,
      database: "postgres",
      password: "marker@",
      ssl: { rejectUnauthorized: true, ca: rootCertificates[0] },
    });
  },
);

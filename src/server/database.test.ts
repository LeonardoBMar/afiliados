import "server-only";
import { rootCertificates } from "node:tls";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("postgres", { spy: true });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  vi.resetModules();
});

it("exige a conexão da aplicação apenas quando a DAL pede o banco", async () => {
  vi.stubEnv("SITE_URL", "http://localhost:3000");
  vi.stubEnv("DATABASE_URL", undefined);
  vi.stubEnv("MIGRATION_DATABASE_URL", "postgres://owner:test@127.0.0.1/db");
  const { getDatabase } = await import("./database");
  expect(getDatabase).toThrow("Configure DATABASE_URL");
});

it("reutiliza o cliente Drizzle e compila SQL sem executar a consulta", async () => {
  vi.stubEnv("SITE_URL", "http://localhost:3000");
  vi.stubEnv("DATABASE_URL", "postgres://app:test@127.0.0.1/db");
  vi.stubEnv("DATABASE_APP_ROLE", "app");
  vi.stubEnv("DATABASE_MIGRATION_ROLE", "owner");
  const { getDatabase } = await import("./database");
  const db = getDatabase();
  expect(getDatabase()).toBe(db);
  const query = db.select({ value: sql`1` }).from(sql`(values (1)) as t`);
  expect(query.toSQL().sql).toContain("select 1");
});

it("envia a CA ao driver e exige certificado válido no pooler", async () => {
  vi.stubEnv("SITE_URL", "http://localhost:3000");
  vi.stubEnv("DATABASE_APP_ROLE", "app");
  vi.stubEnv("DATABASE_MIGRATION_ROLE", "owner");
  vi.stubEnv("DATABASE_CA_PEM", rootCertificates[0]);
  const url =
    "postgres://app.ref:marker@aws-0-example.pooler.supabase.com:6543/db?sslmode=verify-full";
  vi.stubEnv("DATABASE_URL", url);
  const { getDatabase } = await import("./database");
  getDatabase();
  expect(postgres).toHaveBeenCalledWith(url, {
    prepare: false,
    ssl: { ca: rootCertificates[0], rejectUnauthorized: true },
  });
});

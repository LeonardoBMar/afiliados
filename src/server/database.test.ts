import "server-only";
import { sql } from "drizzle-orm";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

afterEach(() => {
  vi.unstubAllEnvs();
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
  const { getDatabase } = await import("./database");
  const db = getDatabase();
  expect(getDatabase()).toBe(db);
  const query = db.select({ value: sql`1` }).from(sql`(values (1)) as t`);
  expect(query.toSQL().sql).toContain("select 1");
});

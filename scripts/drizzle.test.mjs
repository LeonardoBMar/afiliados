import { afterEach, expect, it, vi } from "vitest";
import config from "../drizzle.config.ts";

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

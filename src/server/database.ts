import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { databaseSsl, env } from "@/lib/env/server";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";

let database: PostgresJsDatabase | undefined;

export function getDatabase(): PostgresJsDatabase {
  if (database) return database;
  if (!env.DATABASE_URL) {
    throw new Error("Configure DATABASE_URL para acessar o banco de dados.");
  }

  // O pooler transacional do Supabase não aceita prepared statements.
  const client = postgres(env.DATABASE_URL, {
    prepare: false,
    ssl: databaseSsl,
  });
  database = drizzle(client);
  return database;
}

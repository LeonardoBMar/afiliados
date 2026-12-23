import { defineConfig } from "drizzle-kit";
import config from "./drizzle.config";
import { supabaseMigrationCredentials } from "./src/lib/env/schema.ts";

export default defineConfig({
  ...config,
  dialect: "postgresql",
  dbCredentials: supabaseMigrationCredentials(process.env),
});

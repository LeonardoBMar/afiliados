import { defineConfig } from "drizzle-kit";
import config from "./drizzle.config";
import { localMigrationUrl } from "./src/lib/env/schema.ts";

export default defineConfig({
  ...config,
  dialect: "postgresql",
  dbCredentials: { url: localMigrationUrl(process.env) },
});

import "server-only";

import { databaseTls, validateEnv } from "./schema";

export const env = validateEnv(process.env);
export const databaseSsl = env.DATABASE_URL
  ? databaseTls(new URL(env.DATABASE_URL), env.DATABASE_CA_PEM)
  : undefined;
export const isDevelopment = process.env.NODE_ENV === "development";
export const designTokensFile = process.env.KUROTECH_DESIGN_TOKENS_FILE;

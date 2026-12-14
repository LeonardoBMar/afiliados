import "server-only";

import { validateEnv } from "./schema";

export const env = validateEnv(process.env);
export const isDevelopment = process.env.NODE_ENV === "development";
export const designTokensFile = process.env.KUROTECH_DESIGN_TOKENS_FILE;

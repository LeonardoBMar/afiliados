import "server-only";

import { validateEnv } from "./schema";

export const env = validateEnv(process.env);
export const isDevelopment = process.env.NODE_ENV === "development";

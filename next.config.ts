import { join } from "node:path";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import type { NextConfig } from "next";
import { validateEnv } from "./src/lib/env/schema.ts";

validateEnv(process.env);

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  logging: {
    browserToTerminal: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default function config(phase: string): NextConfig {
  if (phase === PHASE_DEVELOPMENT_SERVER) {
    process.env.KUROTECH_DESIGN_TOKENS_FILE = join(
      __dirname,
      "src/styles/tokens.css",
    );
  }

  return {
    ...nextConfig,
    headers() {
      if (phase === PHASE_DEVELOPMENT_SERVER) return [];

      return ["jogo", "prioridade", "orcamento", "vitrineCenario"].map(
        (key) => ({
          source: "/",
          has: [{ type: "query", key }],
          headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }],
        }),
      );
    },
    pageExtensions:
      phase === PHASE_DEVELOPMENT_SERVER
        ? ["dev.tsx", "dev.ts", "tsx", "ts", "jsx", "js"]
        : ["tsx", "ts", "jsx", "js"],
  };
}

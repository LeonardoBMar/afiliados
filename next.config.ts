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
  const development = phase === PHASE_DEVELOPMENT_SERVER;
  if (development) {
    process.env.KUROTECH_DESIGN_TOKENS_FILE = join(
      __dirname,
      "src/styles/tokens.css",
    );
  }

  return {
    ...nextConfig,
    turbopack: {
      ...nextConfig.turbopack,
      ...(development
        ? {}
        : {
            resolveAlias: {
              "@/app/build-development-provider":
                "./src/app/build-development-provider.prod.tsx",
              "@/features/radar/radar-demo-link":
                "./src/features/radar/radar-demo-link.prod.ts",
            },
          }),
    },
    headers() {
      if (development) return [];

      return ["jogo", "prioridade", "orcamento", "vitrineCenario"].map(
        (key) => ({
          source: "/",
          has: [{ type: "query", key }],
          headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }],
        }),
      );
    },
    pageExtensions: development
      ? ["dev.tsx", "dev.ts", "tsx", "ts", "jsx", "js"]
      : ["tsx", "ts", "jsx", "js"],
  };
}

import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => ({
  resolve: { tsconfigPaths: true },
  test:
    mode === "catalog-measure"
      ? { include: ["scripts/catalog.measure.ts"] }
      : { allowOnly: false, pool: "threads", isolate: true },
}));

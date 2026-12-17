import { defineConfig } from "@playwright/test";
import development from "./playwright.dev.config";

export default defineConfig(development, {
  testMatch: "**/*.visual.ts",
  outputDir: "./build/playwright-visual",
  snapshotPathTemplate: "{testDir}/references/{platform}/{arg}{ext}",
  updateSnapshots: "none",
  use: {
    reducedMotion: "reduce",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    deviceScaleFactor: 1,
  },
});

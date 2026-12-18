import { defineConfig } from "@playwright/test";
import { failureEvidence } from "./playwright.shared";

const baseURL = "http://127.0.0.1:3414";

export default defineConfig({
  reporter: [["list"], ["./scripts/journey-report.ts"]],
  testDir: "./e2e-dev",
  testMatch: "**/*.e2e.ts",
  outputDir: "./build/playwright-dev",
  use: { baseURL, ...failureEvidence },
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3414",
    url: `${baseURL}/design-system`,
    reuseExistingServer: false,
  },
});

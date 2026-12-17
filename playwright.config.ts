import { defineConfig } from "@playwright/test";
import { failureEvidence } from "./playwright.shared";

const baseURL = "http://127.0.0.1:3413";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  outputDir: "./build/playwright",
  use: { baseURL, ...failureEvidence },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3413",
    url: baseURL,
    reuseExistingServer: false,
  },
});

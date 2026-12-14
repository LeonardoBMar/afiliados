import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3413";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  outputDir: "./build/playwright",
  use: { baseURL },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3413",
    url: baseURL,
    reuseExistingServer: false,
  },
});

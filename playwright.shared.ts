import type { PlaywrightTestConfig } from "@playwright/test";
export const validation = {
  forbidOnly: true,
  reporter: [["list"], ["./scripts/journey-report.ts"]],
} satisfies PlaywrightTestConfig;
export const failureEvidence = {
  screenshot: "only-on-failure",
  trace: { mode: "retain-on-failure", sources: false, attachments: false },
} as const;

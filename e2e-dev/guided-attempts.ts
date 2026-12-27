import type { Page } from "@playwright/test";

export function observeAttempts(page: Page) {
  const attempts: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/api/modo-guiado/consulta"))
      attempts.push(request.postDataJSON().submission.attemptId);
  });
  return attempts;
}

import { expect, it, vi } from "vitest";
import { POST } from "@/app/(dev)/api/modo-guiado/metricas/route.dev";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/env/server", () => ({ isDevelopment: true }));
it("limpa uma sessão sem novos acessos e encerra o agendamento após o último agregado", async () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date("2026-06-15T15:00:00Z"));
    const scope = crypto.randomUUID(),
      attemptId = crypto.randomUUID();
    const send = (event: unknown) =>
      POST(
        new Request("http://localhost/", {
          method: "POST",
          body: JSON.stringify({ scope, event }),
        }),
      );
    await send({
      type: "started",
      game: "cs2",
      priority: "fluidez",
      attemptId,
    });
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(30 * 86400000);
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(702 * 86400000);
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});

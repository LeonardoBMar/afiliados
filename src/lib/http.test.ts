import { it, expect, vi, afterEach } from "vitest";
import { z } from "zod";
import { requestJson, sendRequest } from "./http";
afterEach(() => {
  vi.unstubAllGlobals();
});
it("não compartilha cache, combina cancelamento e valida dados externos", async () => {
  const cancel = new AbortController();
  const fetcher = vi.fn(async (_url: string, init: RequestInit) => {
    void init;
    return Response.json({ wrong: true });
  });
  vi.stubGlobal("fetch", fetcher);
  await expect(
    requestJson("/test", z.string(), { signal: cancel.signal }),
  ).rejects.toThrow("Resposta inválida.");
  expect(fetcher.mock.calls[0]?.[1].cache).toBe("no-store");
  cancel.abort();
  expect(fetcher.mock.calls[0]?.[1].signal?.aborted).toBe(true);
});
it("preserva o status HTTP e aceita respostas sem corpo", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 })),
  );
  await expect(sendRequest("/test")).rejects.toMatchObject({ status: 503 });
  await expect(sendRequest("/test")).resolves.toMatchObject({ status: 204 });
});

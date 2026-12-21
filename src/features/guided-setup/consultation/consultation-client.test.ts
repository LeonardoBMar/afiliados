import { afterEach, expect, it, vi } from "vitest";
import { guidedDemoReadSchema } from "../schemas";
import { requestGuidedConsultation } from "./consultation-client";

const submission = {
  attemptId: "62999f18-7f45-4fb3-bd86-ea6bf19fa551",
  request: {
    game: "cs2",
    priority: "fluidez",
    resolution: "1080p",
    budgetCents: 500_000,
  },
} as const;
const scope = "ba698bc3-8e41-4f15-8096-511a55b5c076";
const signal = new AbortController().signal;

afterEach(() => vi.unstubAllGlobals());

it.each([
  [503, "service-unavailable"],
  [400, "rejected"],
  [200, "invalid-response"],
] as const)(
  "classifica a resposta HTTP %i e envia somente os dados da consulta",
  async (status, reason) => {
    const fetch = vi.fn(async () => new Response("inconsistente", { status }));
    vi.stubGlobal("fetch", fetch);
    await expect(
      requestGuidedConsultation(scope, "available", submission, { signal }),
    ).resolves.toEqual({ status: "error", reason });
    expect(fetch).toHaveBeenCalledWith("/api/modo-guiado/consulta", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope, scenario: "available", submission }),
      cache: "no-store",
      signal: expect.any(AbortSignal),
    });
  },
);

it("informa falta de conexão sem classificar a consulta como indisponibilidade comercial", async () => {
  vi.stubGlobal("navigator", { onLine: false });
  vi.stubGlobal(
    "fetch",
    vi.fn().mockRejectedValue(new TypeError("sem conexão")),
  );
  await expect(
    requestGuidedConsultation(scope, "available", submission, { signal }),
  ).resolves.toEqual({ status: "error", reason: "offline" });
});

const read = { scope, scenario: "torre-a-sem-estoque", submission };

it("aceita a consulta da demonstração com respostas completas", () => {
  expect(guidedDemoReadSchema.parse(read)).toEqual(read);
});

it.each([
  { scope: "inválido" },
  { scenario: "inexistente" },
  { extra: true },
  { submission: { ...submission, attemptId: "inválido" } },
  {
    submission: {
      ...submission,
      request: { ...submission.request, budgetCents: -1 },
    },
  },
])("recusa uma consulta inválida %j antes da leitura", (change) => {
  expect(guidedDemoReadSchema.safeParse({ ...read, ...change }).success).toBe(
    false,
  );
});

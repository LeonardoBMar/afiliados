import "server-only";

import { setTimeout as delay } from "node:timers/promises";
import { afterEach, expect, it, vi } from "vitest";
import type { GuidedDemoScenario } from "@/features/guided-setup/schemas";
import { developmentCatalog } from "./development-source";

vi.mock("server-only", () => ({}));
const runtime = vi.hoisted(() => ({ isDevelopment: true }));
vi.mock("@/lib/env/server", () => runtime);
vi.mock("node:timers/promises", { spy: true });

afterEach(() => {
  runtime.isDevelopment = true;
  vi.resetAllMocks();
});

function initial(
  scenario: GuidedDemoScenario,
  readNumber = 1,
  signal = new AbortController().signal,
) {
  return developmentCatalog({
    journey: "guided",
    scenario,
    stage: "initial",
    readNumber,
    signal,
  });
}

function exit(scenario: GuidedDemoScenario) {
  return developmentCatalog({ journey: "guided", scenario, stage: "exit" });
}

const available = {
  configurations: expect.arrayContaining([
    expect.objectContaining({ id: "torre-a" }),
  ]),
};
const unavailable = "Serviço indisponível na simulação.";

it("bloqueia a criação da fonte fora do desenvolvimento", () => {
  runtime.isDevelopment = false;
  expect(() => initial("available")).toThrow(
    "Simulações disponíveis apenas em desenvolvimento.",
  );
});

it("recupera somente a falha da vitrine ao repetir a leitura", async () => {
  const failure = { journey: "showcase", scenario: "failure" } as const;
  await expect(
    developmentCatalog({ ...failure, retry: false }).load(),
  ).rejects.toThrow("Falha simulada na leitura do catálogo");
  await expect(
    developmentCatalog({ ...failure, retry: true }).load(),
  ).resolves.toMatchObject(available);
  await expect(
    developmentCatalog({
      journey: "showcase",
      scenario: "empty",
      retry: true,
    }).load(),
  ).resolves.toMatchObject({ configurations: [] });
});

it("distingue falha da recomendação e resposta inválida nas duas etapas do Guiado", async () => {
  await expect(
    developmentCatalog({
      journey: "recommendation",
      scenario: "failure",
    }).load(),
  ).rejects.toThrow("Falha simulada na leitura do catálogo");
  await expect(initial("failure").load()).resolves.toBeNull();
  await expect(exit("failure").load()).resolves.toBeNull();
});

it.each([
  ["falha-transitoria", 1],
  ["recuperacao-manual", 2],
] as const)(
  "recupera %s após %i leituras indisponíveis",
  async (scenario, failures) => {
    for (let read = 1; read <= failures; read++)
      await expect(initial(scenario, read).load()).rejects.toThrow(unavailable);
    await expect(initial(scenario, failures + 1).load()).resolves.toMatchObject(
      available,
    );
    await expect(exit(scenario).load()).resolves.toMatchObject(available);
  },
);

it("separa a indisponibilidade persistente da falha ao reconferir", async () => {
  await expect(initial("servico-indisponivel", 3).load()).rejects.toThrow(
    unavailable,
  );
  await expect(exit("servico-indisponivel").load()).resolves.toMatchObject(
    available,
  );
  await expect(initial("reconfirmation-failure").load()).resolves.toMatchObject(
    available,
  );
  await expect(exit("reconfirmation-failure").load()).rejects.toThrow(
    unavailable,
  );
});

it("atrasa a vitrine lenta em 2,5 segundos", async () => {
  vi.mocked(delay).mockResolvedValueOnce(undefined);
  const source = developmentCatalog({
    journey: "showcase",
    scenario: "slow-response",
    retry: false,
  });
  await expect(source.load()).resolves.toMatchObject(available);
  expect(delay).toHaveBeenCalledWith(2500);
});

it.each([
  ["demora", 4000],
  ["timeout", 10000],
] as const)(
  "aplica %s só na primeira leitura e permite cancelar a espera",
  async (scenario, ms) => {
    const controller = new AbortController();
    const pending = initial(scenario, 1, controller.signal).load();
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(delay).toHaveBeenCalledWith(ms, undefined, {
      signal: controller.signal,
    });
    vi.mocked(delay).mockResolvedValue(undefined);
    const first = initial(scenario).load();
    if (scenario === "timeout")
      await expect(first).rejects.toThrow("Tempo excedido na simulação.");
    else await expect(first).resolves.toMatchObject(available);
    await expect(initial(scenario, 2).load()).resolves.toMatchObject(available);
    await expect(exit(scenario).load()).resolves.toMatchObject(available);
    expect(delay).toHaveBeenCalledTimes(2);
  },
);

it("preserva o milissegundo que distingue a consulta e a saída no limite comercial", () => {
  const boundary = Date.parse("2026-12-13T15:00:00Z");
  for (const scenario of [
    "promotion-ends-on-exit",
    "offer-expires-on-exit",
  ] as const) {
    expect(initial(scenario).clock().getTime()).toBe(boundary - 1);
    expect(exit(scenario).clock().getTime()).toBe(boundary);
  }
  expect(exit("offer-before-expiry-on-exit").clock().getTime()).toBe(
    boundary - 1,
  );
  expect(
    developmentCatalog({ journey: "recommendation", scenario: "available" })
      .clock()
      .getTime(),
  ).toBe(boundary);
});

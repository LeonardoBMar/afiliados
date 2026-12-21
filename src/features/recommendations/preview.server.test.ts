import { randomUUID } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { createGuidedConsultation } from "../guided-setup/consultation/consultation";
import { previewRecommendation } from "./preview.server";
import { consultGuidedSetup } from "../guided-setup/consultation/consultation.server";
import { previewShowcase } from "../showcase/preview.server";

vi.mock("server-only", () => ({}));
const runtime = vi.hoisted(() => ({ isDevelopment: false }));
vi.mock("../../lib/env/server", () => runtime);

afterEach(() => {
  runtime.isDevelopment = false;
});

const request = {
  game: "valorant",
  resolution: "1080p",
  priority: "qualidade",
  budgetCents: 450000,
} as const;

it("impede o acesso a ofertas simuladas fora do desenvolvimento", async () => {
  await expect(
    consultGuidedSetup("production", { attemptId: randomUUID(), request }),
  ).resolves.toEqual({ status: "error", reason: "rejected" });
  await expect(previewRecommendation(request)).rejects.toThrow(
    "apenas em desenvolvimento",
  );
});
it("disponibiliza o cenário escolhido em desenvolvimento", async () => {
  runtime.isDevelopment = true;
  await expect(previewRecommendation(request, "withdrawn")).resolves.toEqual({
    status: "unavailable",
    reason: "no-profile-evidence",
  });
  await expect(previewRecommendation(request)).resolves.toMatchObject({
    status: "recommended",
    configuration: { totalCents: 442000 },
  });
});

it.each([
  ["cs2", "fluidez"],
  ["cs2", "qualidade"],
  ["valorant", "fluidez"],
  ["valorant", "qualidade"],
] as const)(
  "compartilha composição, evidência e preferência da vitrine para %s e %s",
  async (game, priority) => {
    runtime.isDevelopment = true;
    const input = { ...request, game, priority };

    for (const [budgetCents, id, totalCents, label] of [
      [442000, "torre-a", 442000, "Configuração disponível"],
      [450050, "torre-a", 442000, "Configuração disponível"],
      [500000, "torre-b", 462000, "Equilibrada"],
    ] as const) {
      const filters = { ...input, budgetCents };
      const showcase = await previewShowcase(filters);
      const result = await createGuidedConsultation(
        (answers) => previewRecommendation(answers),
        () => new Date(),
      )({
        attemptId: randomUUID(),
        request: filters,
      });
      expect(result).toMatchObject({
        status: "recommended",
        configuration: { id, revision: 1, totalCents },
      });
      expect(showcase.status).toBe("available");
      if (showcase.status !== "available" || result.status !== "recommended")
        return;

      const { items, ...configuration } = result.configuration;
      expect(showcase.cards.find((card) => card.label === label)).toMatchObject(
        {
          ...configuration,
          items: items.map(({ model, quantity }) => ({ model, quantity })),
        },
      );
    }
  },
);

it("mantém o centavo abaixo do teto inclusivo da menor torre na consulta do Guiado", async () => {
  runtime.isDevelopment = true;
  const filters = {
    ...request,
    game: "cs2",
    priority: "fluidez",
    budgetCents: 441999,
  } as const;
  const expected = {
    status: "over-budget",
    minimumCents: 442000,
    missingCents: 1,
  };

  await expect(
    createGuidedConsultation(
      (answers) => previewRecommendation(answers),
      () => new Date(),
    )({ attemptId: randomUUID(), request: filters }),
  ).resolves.toEqual(expected);
  await expect(previewShowcase(filters)).resolves.toMatchObject(expected);
});

it("isola o mesmo identificador em duas aberturas com orçamentos diferentes", async () => {
  runtime.isDevelopment = true;
  const attemptId = randomUUID();
  const first = await consultGuidedSetup("a", { attemptId, request });
  const second = await consultGuidedSetup("b", {
    attemptId,
    request: { ...request, budgetCents: 500000 },
  });
  expect(first).toMatchObject({
    status: "recommended",
    configuration: { name: "Torre A (simulação)", revision: 1 },
  });
  expect(second).toMatchObject({
    status: "recommended",
    configuration: { name: "Torre B (simulação)", revision: 1 },
  });
});

it("preserva consultas em curso ao atingir o limite de aberturas e libera vagas após conclusão", async () => {
  runtime.isDevelopment = true;
  const submission = { attemptId: randomUUID(), request };
  const inFlight = Array.from({ length: 128 }, (_, i) =>
    consultGuidedSetup("aba-" + i, submission),
  );
  const full = consultGuidedSetup("aba-extra", submission);
  const conflict = consultGuidedSetup("aba-0", {
    ...submission,
    request: { ...request, budgetCents: 500000 },
  });
  const results = await Promise.all(inFlight);
  expect(results.every((result) => result.status === "recommended")).toBe(true);
  await expect(full).resolves.toEqual({
    status: "error",
    reason: "service-unavailable",
  });
  await expect(conflict).resolves.toEqual({
    status: "error",
    reason: "rejected",
  });
  await expect(
    consultGuidedSetup("aba-extra", submission),
  ).resolves.toMatchObject({ status: "recommended" });
});

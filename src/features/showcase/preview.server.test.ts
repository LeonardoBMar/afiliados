import { expect, it, vi } from "vitest";
import { previewShowcase } from "./preview.server";

vi.mock("server-only", () => ({}));
const runtime = vi.hoisted(() => ({ isDevelopment: false }));
vi.mock("../../lib/env/server", () => runtime);

const profile = {
  game: "valorant",
  priority: "qualidade",
  resolution: "1080p",
};

it("impede simulações fora do desenvolvimento", async () => {
  await expect(previewShowcase(profile)).rejects.toThrow(
    "apenas em desenvolvimento",
  );
});

it("identifica o cenário de desenvolvimento e aplica o teto informado", async () => {
  runtime.isDevelopment = true;
  try {
    expect(
      await previewShowcase({ ...profile, budgetCents: 441999 }, "over-budget"),
    ).toEqual({
      simulation: true,
      scenario: "over-budget",
      status: "over-budget",
      minimumCents: 442000,
      missingCents: 1,
    });
    expect(await previewShowcase(profile, "single-build")).toMatchObject({
      simulation: true,
      status: "available",
      cards: [{ profile }],
    });
  } finally {
    runtime.isDevelopment = false;
  }
});

it("distingue falha de leitura de indisponibilidade", async () => {
  runtime.isDevelopment = true;
  try {
    await expect(previewShowcase(profile, "failure")).rejects.toThrow(
      "Falha simulada",
    );
  } finally {
    runtime.isDevelopment = false;
  }
});

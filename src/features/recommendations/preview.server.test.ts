import { afterEach, expect, it, vi } from "vitest";
import { previewRecommendation } from "./preview.server";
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
};

it("impede o acesso a ofertas simuladas fora do desenvolvimento", async () => {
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
])(
  "compartilha composição, evidência e preferência da vitrine para %s e %s",
  async (game, priority) => {
    runtime.isDevelopment = true;
    const input = { ...request, game, priority };

    for (const [budgetCents, id, totalCents, label] of [
      [450000, "torre-a", 442000, "Configuração disponível"],
      [500000, "torre-b", 462000, "Equilibrada"],
    ] as const) {
      const filters = { ...input, budgetCents };
      const showcase = await previewShowcase(filters);
      const result = await previewRecommendation(filters);
      expect(result).toMatchObject({
        status: "recommended",
        configuration: { id, totalCents },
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

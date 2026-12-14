import { afterEach, expect, it, vi } from "vitest";
import { previewRecommendation } from "./preview.server";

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
  });
  await expect(previewRecommendation(request)).resolves.toMatchObject({
    status: "recommended",
    configuration: { totalCents: 442000 },
  });
});

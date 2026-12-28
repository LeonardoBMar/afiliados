import "server-only";
import { expect, it, vi } from "vitest";
import { readCatalog } from "@/features/catalog/read";
import { readRecommendation } from "@/features/recommendations/queries";
import { profileRequest } from "@/features/catalog/slices";
import { developmentCatalog, guidedDesktopCatalog } from "./development-source";
import { evaluateGuidedModalities } from "./guided-modalities";
import type { GuidedDemoScenario } from "@/features/guided-setup/schemas";
import type { GuidedRequest } from "@/features/catalog/schemas";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env/server", () => ({ isDevelopment: true }));
const request = {
  game: "cs2",
  resolution: "1080p",
  priority: "fluidez",
  budgetCents: 475_000,
} as const;

async function initial(
  scenario: GuidedDemoScenario,
  answers: GuidedRequest = request,
) {
  const source = developmentCatalog({
    journey: "guided",
    stage: "initial",
    scenario,
    readNumber: 1,
    signal: new AbortController().signal,
  });
  return readCatalog(source, profileRequest(answers));
}

it("compara o Atlas G no teto com a montagem do mesmo perfil sem adicionar ofertas avulsas", async () => {
  const { catalog, now } = await initial("available");
  const { recommendation } = await readRecommendation(
    request,
    developmentCatalog({
      journey: "guided",
      stage: "initial",
      scenario: "available",
      readNumber: 1,
      signal: new AbortController().signal,
    }),
  );
  const result = await evaluateGuidedModalities(
    { catalog, now },
    request,
    "available",
    guidedDesktopCatalog,
  );
  expect(result).toMatchObject({
    status: "both-eligible",
    primaryModality: "desktop",
    alternativeModality: "parts",
    modalities: {
      desktop: {
        status: "recommended",
        desktop: { id: "atlas-g", pixCents: 475_000, readyToUse: true },
      },
      parts: {
        status: "recommended",
        configuration: { id: "torre-b", totalCents: 462_000 },
      },
    },
  });
  expect(result.modalities.parts).toEqual(recommendation);
});

it("preserva as peças se a fonte de montados falhar", async () => {
  const { catalog, now } = await initial("available");
  const result = await evaluateGuidedModalities(
    { catalog, now },
    request,
    "available",
    async () => {
      throw new Error("offline");
    },
  );
  expect(result.modalities).toMatchObject({
    desktop: { status: "error" },
    parts: { status: "recommended" },
  });
});

it("não injeta o Atlas G quando não há fonte de montados", async () => {
  const { catalog, now } = await initial("available");
  const result = await evaluateGuidedModalities(
    { catalog, now },
    request,
    "available",
  );
  expect(result.modalities).toMatchObject({
    desktop: { status: "unavailable" },
    parts: { status: "recommended" },
  });
});

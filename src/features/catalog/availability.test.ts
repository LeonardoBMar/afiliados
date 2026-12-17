import { expect, it } from "vitest";
import { createCatalog, referenceTime } from "../../mocks/catalog";
import { evaluateTowers } from "./availability";

const request = {
  game: "cs2",
  priority: "fluidez",
  resolution: "1080p",
} as const;

function singleTower() {
  const catalog = createCatalog("single");
  const profile = catalog.configurations[0]?.profiles[0];
  if (!profile?.benchmark) throw new Error("Medição ausente");
  return { catalog, profile, benchmark: profile.benchmark };
}

it.each([
  ["métrica", { metric: "minimum-fps" }],
  ["torre", { configurationId: "torre-b" }],
  ["revisão", { revision: 2 }],
  ["jogo", { game: "valorant" }],
  ["prioridade", { priority: "qualidade" }],
  ["resolução", { resolution: "1440p" }],
  ["ajuste", { preset: "alto" }],
  ["versão divergente", { gameVersion: "outra" }],
  ["versão ausente", { gameVersion: undefined }],
] as const)(
  "preserva a torre e omite apenas os FPS com %s incompatível",
  (_, change) => {
    const { catalog, benchmark } = singleTower();
    Object.assign(benchmark, change);
    const result = evaluateTowers(catalog, request, Date.parse(referenceTime));
    expect(result).toMatchObject({
      status: "available",
      towers: [
        {
          id: "torre-a",
          totalCents: 442000,
          profile: { ...request, benchmark: undefined },
        },
      ],
    });
  },
);

it("rejeita ajuste desconhecido mesmo quando coincide com o perfil", () => {
  const { catalog, profile, benchmark } = singleTower();
  profile.preset = benchmark.preset = "unknown";
  expect(
    evaluateTowers(catalog, request, Date.parse(referenceTime)),
  ).toMatchObject({
    status: "available",
    towers: [{ profile: { benchmark: undefined } }],
  });
});

it("aceita a versão da medição se o perfil não exigir uma versão", () => {
  const { catalog, profile } = singleTower();
  delete profile.gameVersion;
  expect(
    evaluateTowers(catalog, request, Date.parse(referenceTime)),
  ).toMatchObject({
    status: "available",
    towers: [
      {
        profile: {
          benchmark: { fps: 100, gameVersion: "Demonstração 2026.12" },
        },
      },
    ],
  });
});

it("soma a menor oferta válida por item e descarta a torre se faltar a quantidade exata", () => {
  const { catalog } = singleTower();
  catalog.offers.reverse();
  const now = Date.parse(referenceTime);
  expect(evaluateTowers(catalog, request, now)).toMatchObject({
    status: "available",
    towers: [{ totalCents: 442000 }],
  });
  const memory = catalog.offers.find((o) => o.modelId === "memory");
  if (!memory) throw new Error("Memória ausente");
  memory.quantity = 1;
  expect(evaluateTowers(catalog, request, now)).toEqual({
    status: "unavailable",
    reason: "no-complete-offers",
  });
});

it("recusa um total que perde precisão mesmo com ofertas individuais seguras", () => {
  const { catalog } = singleTower();
  for (const offer of catalog.offers) offer.pixCents = Number.MAX_SAFE_INTEGER;
  expect(() =>
    evaluateTowers(catalog, request, Date.parse(referenceTime)),
  ).toThrow(RangeError);
});

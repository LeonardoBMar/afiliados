// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test } from "vitest";
import { createMockQuery } from "../../../mocks/recommendations";
import { toGuidedConsultationResult } from "../consultation/consultation-result";
import { GuidedEvidence } from "./guided-evidence";
import type { Configuration } from "../offers/offer-recheck";
import { guidedRecommendedSchema } from "../schemas";

afterEach(cleanup);

const gaming = {
  game: "cs2",
  priority: "fluidez",
  resolution: "1080p",
  preset: "Alto",
  rationale: "A torre atende ao perfil escolhido.",
  reference: { simulated: true },
} as const;
const measurement = {
  metric: "average-fps",
  fps: 142.5,
  preset: "Alto",
  reference: { simulated: true },
} as const;
const profile = "CS2 · Fluidez · 1080p";

async function showEvidence(
  evidence: Configuration["evidence"],
  label = profile,
) {
  const user = userEvent.setup();
  const budgetCents = 450_099;
  const result = toGuidedConsultationResult(
    await createMockQuery()({
      game: "cs2",
      priority: "fluidez",
      resolution: "1080p",
      budgetCents,
    }),
  );
  if (result.status !== "recommended") throw new Error("Torre ausente");
  const { configuration } = guidedRecommendedSchema.parse({
    ...result,
    configuration: { ...result.configuration, evidence },
  });
  render(
    <GuidedEvidence
      configuration={configuration}
      profile={label}
      budgetCents={budgetCents}
    />,
  );
  return () => user.click(screen.getByText("Ver critérios e fontes"));
}

test("distingue fontes, datas e métodos com a mesma versão e ajuste do jogo", async () => {
  const open = await showEvidence({
    ...gaming,
    gameVersion: "1.2",
    date: "2026-01-01",
    methodology: "Revisão técnica da torre",
    reference: { simulated: false, url: "https://lab.test/avaliacao" },
    benchmark: {
      ...measurement,
      gameVersion: "1.2",
      date: "2026-03-02",
      methodology: "Média de três execuções",
      reference: { simulated: false, url: "https://lab.test/medicao" },
      upscaling: "DLSS Qualidade",
      frameGeneration: "DLSS 3",
    },
  });
  expect(screen.getByText("142,5 FPS médios")).toBeTruthy();
  expect(
    screen.getByText(profile + " · ajuste Alto", {
      selector: "p:not(details p)",
    }),
  ).toBeTruthy();
  expect(screen.getByText("Versão do jogo 1.2")).toBeTruthy();
  expect(
    screen.getByText("Reconstrução de imagem com DLSS Qualidade"),
  ).toBeTruthy();
  expect(screen.getByText("Geração de quadros com DLSS 3")).toBeTruthy();
  await open();
  expect(screen.getByText("Versão avaliada do jogo 1.2")).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: "Fonte da avaliação" })
      .getAttribute("href"),
  ).toBe("https://lab.test/avaliacao");
  expect(
    screen.getByRole("link", { name: "Fonte da medição" }).getAttribute("href"),
  ).toBe("https://lab.test/medicao");
  expect(screen.getByText("01/01/2026").getAttribute("datetime")).toBe(
    "2026-01-01",
  );
  expect(screen.getByText("02/03/2026").getAttribute("datetime")).toBe(
    "2026-03-02",
  );
  expect(screen.getByText("Revisão técnica da torre")).toBeTruthy();
  expect(screen.getByText("Média de três execuções")).toBeTruthy();
  expect(screen.queryByText(/simulada/)).toBeNull();
});

test.each(["cotidiano", "multitarefa"] as const)(
  "explica o perfil de %s sem oferecer métricas de jogo",
  async (workload) => {
    const label = "Estudar e trabalhar · " + workload;
    const open = await showEvidence(
      {
        purpose: "study-work",
        workload,
        rationale: "Memória adequada para as atividades avaliadas.",
        reference: { simulated: true },
      },
      label,
    );
    expect(
      screen.getByText("Memória adequada para as atividades avaliadas."),
    ).toBeTruthy();
    expect(screen.getByText(/R\$\s*4\.500,99/)).toBeTruthy();
    await open();
    expect(screen.getByText(label)).toBeTruthy();
    expect(screen.getByText("Fonte da avaliação simulada")).toBeTruthy();
    expect(
      screen.queryByText(
        /Desempenho em jogo|FPS|medição|ajuste|versão do jogo/i,
      ),
    ).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  },
);

test("sem ajuste conhecido, exibe o perfil sem inventar uma medição", async () => {
  const open = await showEvidence({ ...gaming, preset: "unknown" });
  await open();
  expect(screen.getByText(profile)).toBeTruthy();
  expect(
    screen.queryByText(/ajuste|unknown|FPS médios|Fonte da medição/i),
  ).toBeNull();
});

test("omite campos desconhecidos sem ocultar uma média simulada com ajuste conhecido", async () => {
  const open = await showEvidence({
    ...gaming,
    gameVersion: "unknown",
    methodology: "unknown",
    benchmark: {
      ...measurement,
      gameVersion: "unknown",
      methodology: "unknown",
      upscaling: "unknown",
      frameGeneration: "unknown",
    },
  });
  expect(screen.getByText("142,5 FPS médios")).toBeTruthy();
  expect(
    screen.getByText(profile + " · ajuste Alto · medição simulada"),
  ).toBeTruthy();
  await open();
  expect(screen.getByText(profile + " · ajuste Alto")).toBeTruthy();
  expect(screen.getByText("Fonte da medição simulada")).toBeTruthy();
  expect(
    screen.queryByText(
      /unknown|versão|reconstrução de imagem|geração de quadros/i,
    ),
  ).toBeNull();
  expect(screen.queryByRole("time")).toBeNull();
});

test.each(["avaliação", "medição"])(
  "somente a fonte da %s é simulada",
  async (kind) => {
    const external = {
      simulated: false,
      url: "https://lab.test/fonte",
    } as const;
    const simulated = { simulated: true } as const;
    const evaluation = kind === "avaliação";
    const open = await showEvidence({
      ...gaming,
      reference: evaluation ? simulated : external,
      benchmark: {
        ...measurement,
        reference: evaluation ? external : simulated,
      },
    });
    const suffix = evaluation ? "" : " · medição simulada";
    expect(
      screen.getByText(profile + " · ajuste Alto" + suffix, {
        selector: "p:not(details p)",
      }),
    ).toBeTruthy();
    await open();
    expect(screen.getByText("Fonte da " + kind + " simulada")).toBeTruthy();
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(
      screen
        .getByRole("link", {
          name: evaluation ? "Fonte da medição" : "Fonte da avaliação",
        })
        .getAttribute("href"),
    ).toBe(external.url);
  },
);

test("sem medição, preserva o ajuste e a versão da avaliação nos critérios", async () => {
  const open = await showEvidence({
    ...gaming,
    purpose: "gaming",
    preset: "Baixo",
    gameVersion: "2.4",
    reference: { simulated: false, url: "https://lab.test/avaliacao" },
  });
  expect(
    screen.getByText(
      "Ainda não temos uma medição comparável de FPS para esta configuração.",
    ),
  ).toBeTruthy();
  await open();
  expect(screen.getByText(profile + " · ajuste Baixo")).toBeTruthy();
  expect(screen.getByText("Versão avaliada do jogo 2.4")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Fonte da avaliação" })).toBeTruthy();
  expect(
    screen.queryByText(/FPS médios|Fonte da medição|Versão do jogo/i),
  ).toBeNull();
});

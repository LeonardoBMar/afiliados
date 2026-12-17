import { readdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { radarScenarioSchema } from "../src/features/radar/preview-scenarios";
import { showcaseScenarioSchema } from "../src/features/showcase/preview-scenarios";

const publicStatuses = new Set(["over-budget", "unavailable", "empty"]);

function scenarioTokens(scenario: string) {
  return [
    JSON.stringify(scenario),
    `'${scenario}'`,
    ...(scenario.includes("-") ? [scenario] : []),
  ];
}

test("mantém a Home pública livre de ofertas fictícias e de destinos de busca ainda indisponíveis", async ({
  page,
  request,
}) => {
  await page.goto("/");
  const radar = page.getByRole("region", { name: "Radar de Ofertas" });
  await expect(radar.getByRole("status")).toHaveText(
    "Nenhuma oferta válida disponível no momento.",
  );
  await expect(radar.getByText("Dados de demonstração")).toHaveCount(0);
  await expect(radar.getByRole("link", { name: "Ver todas" })).toHaveCount(0);
  expect(
    (await request.get("/design-system/radar?cenario=price-change")).status(),
  ).toBe(404);
});

test("não expõe RadarDemoLink nem identificadores de cenários no JavaScript público", async ({
  request,
}) => {
  // Inclui outras rotas e módulos sob demanda, mesmo sem requisição pela Home.
  const scripts = (await readdir(".next/static", { recursive: true })).filter(
    (file) => file.endsWith(".js"),
  );
  expect(scripts.length).toBeGreaterThan(0);

  const forbiddenTokens = new Set([
    "RadarDemoLink",
    "design-system/radar",
    ...radarScenarioSchema.options.flatMap(scenarioTokens),
    ...showcaseScenarioSchema.options
      .filter((scenario) => !publicStatuses.has(scenario))
      .flatMap(scenarioTokens),
  ]);

  const homeHtml = await (await request.get("/")).text();
  for (const token of forbiddenTokens) {
    expect(homeHtml, `HTML público vazou ${token}`).not.toContain(token);
  }

  for (const file of scripts) {
    const url = `/_next/static/${file.replaceAll("\\", "/")}`;
    const response = await request.get(url);
    expect(response.ok(), `Falha ao baixar ${url}`).toBe(true);
    const body = await response.text();
    for (const token of forbiddenTokens) {
      expect(body, `Chunk público ${url} vazou ${token}`).not.toContain(token);
    }
  }
});

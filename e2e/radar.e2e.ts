import { expect, test } from "@playwright/test";
import { radarScenarioSchema } from "../src/features/radar/preview-scenarios";
import { showcaseScenarioSchema } from "../src/features/showcase/preview-scenarios";

const publicStatuses = new Set(["over-budget", "unavailable", "empty"]);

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
  page,
  request,
}) => {
  const scriptUrls = new Set<string>();
  page.on("response", (response) => {
    const { pathname } = new URL(response.url());
    if (pathname.startsWith("/_next/static/") && pathname.endsWith(".js"))
      scriptUrls.add(pathname);
  });

  await page.goto("/", { waitUntil: "networkidle" });
  const referenced = await page.evaluate(() =>
    Array.from(
      document.querySelectorAll(
        'script[src^="/_next/static/"], link[as="script"][href^="/_next/static/"]',
      ),
    )
      .map((el) => el.getAttribute("src") ?? el.getAttribute("href"))
      .filter((url): url is string => Boolean(url && url.endsWith(".js"))),
  );
  for (const url of referenced) scriptUrls.add(url);
  expect(scriptUrls.size).toBeGreaterThan(0);

  const forbiddenTokens = [
    "RadarDemoLink",
    "/design-system/radar",
    "design-system/radar",
    ...radarScenarioSchema.options.flatMap((scenario) => [
      JSON.stringify(scenario),
      `'${scenario}'`,
      ...(scenario.includes("-") ? [scenario] : []),
    ]),
    ...showcaseScenarioSchema.options
      .filter((scenario) => !publicStatuses.has(scenario))
      .flatMap((scenario) => [
        JSON.stringify(scenario),
        `'${scenario}'`,
        ...(scenario.includes("-") ? [scenario] : []),
      ]),
  ];

  const homeHtml = await (await request.get("/")).text();
  for (const token of forbiddenTokens) {
    expect(homeHtml, `HTML público vazou ${token}`).not.toContain(token);
  }

  for (const url of scriptUrls) {
    const response = await request.get(url);
    expect(response.ok(), `Falha ao baixar ${url}`).toBe(true);
    const body = await response.text();
    for (const token of forbiddenTokens) {
      expect(body, `Chunk público ${url} vazou ${token}`).not.toContain(token);
    }
  }
});

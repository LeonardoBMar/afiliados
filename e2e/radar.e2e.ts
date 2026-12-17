import { expect, test } from "@playwright/test";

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

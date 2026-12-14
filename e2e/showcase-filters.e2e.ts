import { expect, test } from "@playwright/test";

test("restaura e altera os filtros em produção sem dados de demonstração", async ({
  page,
  request,
}) => {
  await page.goto("/?jogo=valorant&prioridade=qualidade&orcamento=09999.0");

  await expect(page).toHaveURL(
    "/?jogo=valorant&prioridade=qualidade&orcamento=9999",
  );
  await expect(
    page.getByRole("heading", { name: "Configurações para Valorant em 1080p" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Qualidade de imagem", pressed: true }),
  ).toBeVisible();
  await expect(page.getByText("Dados de demonstração")).toHaveCount(0);
  expect((await request.get("/api/vitrine")).status()).toBe(404);

  await page.getByRole("button", { name: "CS2" }).click();
  await page.getByRole("button", { name: "Até R$ 3 mil" }).click();
  await expect(
    page.getByRole("heading", { name: "Configurações para CS2 em 1080p" }),
  ).toBeVisible();
  await expect(page).toHaveURL("/?prioridade=qualidade&orcamento=3000");
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Até R$ 3 mil", pressed: true }),
  ).toBeVisible();
});

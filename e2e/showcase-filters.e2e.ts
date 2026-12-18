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
  for (const path of [
    "/api/vitrine",
    "/api/vitrine?vitrineCenario=full-showcase&tentarNovamente=1",
  ]) {
    expect((await request.get(path, { maxRedirects: 0 })).status()).toBe(404);
  }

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

test("prioridade e orçamento ficam lado a lado no desktop e empilham no celular", async ({
  page,
}) => {
  await page.goto("/");
  const priority = page.getByRole("group", { name: "Prioridade em 1080p" });
  const budget = page.getByRole("group", { name: "Orçamento", exact: true });
  for (const width of [1366, 320]) {
    await page.setViewportSize({ width, height: 768 });
    const first = await priority.boundingBox();
    const second = await budget.boundingBox();
    if (!first || !second) throw new Error("Filtros ausentes");
    if (width === 1366) {
      expect(second.y).toBe(first.y);
      expect(second.x).toBeGreaterThanOrEqual(first.x + first.width);
    } else {
      expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
    }
  }
});

test("ao voltar pelo teclado em tela baixa, a cápsula não cobre os filtros", async ({
  page,
}) => {
  await page.setViewportSize({ width: 356, height: 240 });
  await page.goto("/");
  const clear = page.getByRole("button", { name: "Limpar filtros" });
  await clear.focus();
  const nav = page.getByRole("navigation", { name: "Navegação principal" });
  const bottom = await nav.evaluate((el) => el.getBoundingClientRect().bottom);
  for (const name of [
    "Personalizar",
    "Até R$ 5 mil",
    "Até R$ 4 mil",
    "Até R$ 3 mil",
    "Qualquer orçamento",
    "Qualidade de imagem",
    "Fluidez",
  ]) {
    await page.keyboard.press("Shift+Tab");
    const button = page.getByRole("button", { name, exact: true });
    await expect(button).toBeFocused();
    expect((await button.boundingBox())?.y, name).toBeGreaterThanOrEqual(
      bottom,
    );
  }
});

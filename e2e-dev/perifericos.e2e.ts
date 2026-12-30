import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function expectBuildInsideHeader(page: Page) {
  const nav = page.getByRole("navigation", { name: "Navegação principal" });
  for (const width of [1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const capsule = await nav.boundingBox();
    const build = await nav
      .getByRole("button", { name: /Minha Build/ })
      .boundingBox();
    if (!capsule || !build) throw new Error("Cabeçalho indisponível");
    expect(build.x + build.width).toBeLessThanOrEqual(
      capsule.x + capsule.width,
    );
  }
}

test("abre a vitrine, compara mouses e retorna da ficha à mesma seleção", async ({
  page,
}) => {
  await page.goto("/");
  await expectBuildInsideHeader(page);
  await page.getByRole("link", { name: "Periféricos", exact: true }).click();
  await page.waitForURL("**/perifericos");
  const mouse = page
    .getByRole("article")
    .filter({ hasText: "Vector M2 Wireless" });
  await mouse.getByRole("checkbox").check();
  await page
    .getByRole("checkbox", { name: /Comparar Vector M2 Com Fio/ })
    .check();
  await expect(
    page.getByRole("status").filter({ hasText: "modelos na comparação" }),
  ).toContainText("2 de 4");
  const compare = page.getByRole("button", { name: "Comparar", exact: true });
  await compare.click();
  await expect(page.getByRole("dialog")).toContainText("74 g");
  const offers = page.getByRole("button", {
    name: /outra loja de Vector M2 Wireless/,
  });
  await offers.click();
  await expect(
    page.getByRole("dialog", { name: /Vector M2 Wireless/ }),
  ).toContainText("249,90");
  await page.keyboard.press("Escape");
  await expect(offers).toBeFocused();
  await page.getByRole("button", { name: "Fechar comparação" }).click();
  await expect(compare).toBeFocused();
  await mouse.getByRole("link").press("Enter");
  await page.waitForURL("**/produto/vector-m2?retorno=*");
  await page.getByRole("link", { name: "Voltar a Periféricos" }).click();
  await expect(mouse.getByRole("link")).toBeFocused();
  await expect(mouse.getByRole("checkbox")).toBeChecked();
  await expect(compare).toBeEnabled();
});

test.describe("Toque", () => {
  test.use({
    hasTouch: true,
    viewport: { width: 320, height: 720 },
    reducedMotion: "reduce",
  });
  test("adicionar na vitrine preserva a posição e o filtro abre a Busca no celular", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Abrir menu" }).tap();
    await page
      .getByRole("dialog", { name: "Menu" })
      .getByRole("link", { name: "Periféricos" })
      .tap();
    await page.waitForURL("**/perifericos");
    const hub = page.getByRole("article").filter({ hasText: "Arc Hub USB" });
    await expect(page.getByRole("checkbox", { name: /Comparar/ })).toHaveCount(
      2,
    );
    const button = hub.getByRole("button", { name: /Minha Build/ });
    await button.scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => window.scrollY);
    await button.tap();
    await expect(hub.getByRole("button", { name: /Adicionado/ })).toBeVisible();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: "Item adicionado à Minha Build." }),
    ).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBeCloseTo(y, 0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.getByRole("link", { name: "Peso 58 g", exact: true }).tap();
    await page.waitForURL(/\/busca\?.*peso=58\+g/);
    await expect(page.getByRole("article")).toContainText("Vector M2 Wireless");
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: "Minha Build 1 modelo", exact: true }),
    ).toBeVisible();
    await expectBuildInsideHeader(page);
  });
});

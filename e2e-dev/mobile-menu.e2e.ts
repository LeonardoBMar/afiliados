import { expect, test } from "@playwright/test";

test("o catálogo demonstra os destinos do menu e os atalhos de busca e Minha Build em 320 px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/design-system#cabecalho-desktop");

  const navigation = page.getByRole("navigation", {
    name: "Navegação principal",
  });
  const search = navigation.getByRole("link", { name: "Buscar peças" });
  const build = navigation.getByRole("button", {
    name: "Minha Build 1 modelo",
  });
  const menu = navigation.getByRole("button", { name: "Abrir menu" });
  await expect(search).toHaveAttribute("href", "#demo-busca");
  await expect(build).toHaveAttribute("aria-haspopup", "dialog");
  await expect(navigation.getByRole("group", { name: "Tema" })).toBeHidden();

  await navigation.getByRole("button", { name: "Abrir menu" }).click();
  const drawer = page.getByRole("dialog", { name: "Menu" });
  await expect(drawer.getByRole("link")).toHaveCount(6);

  const theme = drawer.getByRole("button", { name: "Alabaster, tema claro" });
  await theme.click();
  await expect(theme).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");

  const guided = drawer.getByRole("link", { name: "Modo Guiado" });
  await guided.focus();
  await page.keyboard.press("Enter");
  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL("/design-system#demo-modo-guiado");
  await expect(
    page.getByRole("heading", { name: "Modo Guiado" }),
  ).toBeFocused();

  await navigation.getByRole("button", { name: "Abrir menu" }).click();
  await expect(guided).toHaveAttribute("aria-current", "location");
  await expect(guided).toHaveCSS("text-decoration-line", "underline");
  await page.keyboard.press("Escape");
  await search.click();
  await expect(
    page.getByRole("heading", { name: "Buscar peças" }),
  ).toBeFocused();
  await menu.click();
  await drawer
    .getByRole("button", { name: "Minha Build 1 modelo" })
    .press("Enter");
  const panel = page.getByRole("dialog", { name: "Minha Build" });
  await expect(drawer).toBeHidden();
  await expect(panel).toBeVisible();
  await panel.getByRole("button", { name: "Fechar montagem de teste" }).click();
  await expect(menu).toBeFocused();
  await expect(search).toHaveAttribute("aria-current", "location");
  await menu.click();
  await drawer.getByRole("button", { name: "Minha Build 1 modelo" }).click();
  await page.setViewportSize({ width: 1024, height: 160 });
  await page.keyboard.press("Escape");
  await expect(build).toBeFocused();
  await expect
    .poll(() =>
      build.evaluate((control) => {
        const bounds = control.getBoundingClientRect();
        return bounds.top >= 0 && bounds.bottom <= window.innerHeight;
      }),
    )
    .toBe(true);
  await page.setViewportSize({ width: 320, height: 720 });

  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);

  await page.setViewportSize({ width: 768, height: 1024 });
  const tabletTheme = navigation.getByRole("button", {
    name: "Alabaster, tema claro",
  });
  await expect(tabletTheme).toHaveAttribute("aria-pressed", "true");
  await expect(search).toBeVisible();
  await expect(build.getByText("Minha Build")).toBeVisible();

  await navigation.getByRole("button", { name: "Abrir menu" }).click();
  await expect(drawer).toBeVisible();
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(drawer).toBeHidden();
  await expect(
    navigation.getByRole("link", { name: /KuroTech/ }),
  ).toBeFocused();
});

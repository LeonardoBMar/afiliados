import { expect, test } from "@playwright/test";

test("em 320 px, o menu abre com o teclado e devolve o foco ao fechar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/");

  const navigation = page.getByRole("navigation", {
    name: "Navegação principal",
  });
  const brand = navigation.getByRole("link", { name: "KuroTech BR" });
  const menu = navigation.getByRole("button", { name: "Abrir menu" });
  const drawer = page.getByRole("dialog", { name: "Menu" });

  await expect(brand.getByText("KuroTech BR")).toBeInViewport();
  await expect(navigation.getByRole("link")).toHaveCount(1);
  await expect(navigation.getByRole("button")).toHaveCount(1);
  await brand.focus();
  await page.keyboard.press("Tab");
  await expect(menu).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(drawer).toBeVisible();
  await expect(drawer).toHaveCSS("width", "288px");
  await expect(drawer).toHaveCSS("transition-duration", "0.22s");
  const start = drawer.getByRole("link", { name: "Início" });
  await expect(drawer.getByRole("link")).toHaveText([
    "Início",
    "Jogos",
    "Radar de Ofertas",
    "Como funciona",
  ]);
  await expect(start).toHaveAttribute("href", "/");
  await expect(start).toHaveAttribute("aria-current", "page");
  await expect(start).toHaveCSS("text-decoration-line", "underline");
  const close = drawer.getByRole("button", { name: "Fechar menu" });
  const dark = drawer.getByRole("button", { name: "Obsidian, tema escuro" });
  const light = drawer.getByRole("button", { name: "Alabaster, tema claro" });
  await expect(close).toBeFocused();

  await page.keyboard.press("Tab");
  await expect(start).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(light).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  for (const link of await drawer.getByRole("link").all()) {
    await page.keyboard.press("Tab");
    await expect(link).toBeFocused();
  }
  await page.keyboard.press("Tab");
  await expect(dark).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(light).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(menu).toBeFocused();

  await page.keyboard.press("Space");
  await close.click();
  await expect(drawer).toBeHidden();
  await expect(menu).toBeFocused();
});

test("Início no menu público leva à Home e encerra o diálogo", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto("/?origem=teste");
  await page.getByRole("button", { name: "Abrir menu" }).click();
  const drawer = page.getByRole("dialog", { name: "Menu" });
  await page.keyboard.press("Tab");
  await expect(drawer.getByRole("link", { name: "Início" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/");
  await expect(drawer).toBeHidden();
});

test("o fundo fecha o menu no tablet e a página mantém a posição", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 400 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");

  const navigation = page.getByRole("navigation", {
    name: "Navegação principal",
  });
  const menu = navigation.getByRole("button", { name: "Abrir menu" });
  const light = navigation.getByRole("button", {
    name: "Alabaster, tema claro",
  });
  const drawer = page.getByRole("dialog", { name: "Menu" });
  await light.click();
  await page.evaluate(() => window.scrollTo(0, 50));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(50);

  await menu.click();
  await expect(
    drawer.getByRole("button", { name: "Alabaster, tema claro" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(drawer).toHaveCSS("width", "360px");
  await expect(drawer).toHaveCSS("transition-duration", "0s");
  await expect(page.locator("html")).toHaveCSS("overflow-y", "hidden");
  await page.mouse.move(30, 110);
  await page.mouse.wheel(0, 300);
  await page.mouse.click(30, 110);
  await expect(drawer).toBeHidden();
  await expect(menu).toBeFocused();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(50);

  await page.mouse.wheel(0, 300);
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(50);
});

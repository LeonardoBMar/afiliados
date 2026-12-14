import { expect, test } from "@playwright/test";

const sections = [
  ["Jogos", "Qual jogo você quer rodar?"],
  ["Radar de Ofertas", "Radar de Ofertas"],
  ["Como funciona", "Como funciona o KuroTech BR"],
] as const;

test("os atalhos levam ao título visível sem perder os filtros", async ({
  page,
}) => {
  for (const width of [1366, 320]) {
    await page.setViewportSize({ width, height: 720 });
    await page.goto("/?jogo=valorant");
    const nav = page.getByRole("navigation", { name: "Navegação principal" });
    for (const [label, name] of sections) {
      if (width === 320)
        await nav.getByRole("button", { name: "Abrir menu" }).click();
      const link = nav.getByRole("link", { name: label, exact: true });
      await expect(link).toBeVisible();
      await link.focus();
      await page.keyboard.press("Enter");
      const title = page.getByRole("heading", { name, level: 2, exact: true });
      await expect(title).toBeFocused();
      await expect(title).toBeInViewport();
      expect((await title.boundingBox())?.y).toBeGreaterThanOrEqual(80);
      expect(new URL(page.url()).searchParams.get("jogo")).toBe("valorant");
    }
  }
});

test("a Home oferece a marca, o tema e somente destinos disponíveis no cabeçalho", async ({
  page,
}) => {
  await page.goto("/?origem=teste");

  const navigation = page.getByRole("navigation", {
    name: "Navegação principal",
  });
  const brand = navigation.getByRole("link", { name: "KuroTech BR" });

  await expect(navigation.getByRole("link")).toHaveCount(1 + sections.length);
  await expect(navigation.getByRole("button")).toHaveCount(2);
  await expect(brand).toHaveAttribute("href", "/");
  await expect(brand).toHaveAttribute("aria-current", "page");

  await brand.focus();
  for (const [name] of sections) {
    await page.keyboard.press("Tab");
    await expect(
      navigation.getByRole("link", { name, exact: true }),
    ).toBeFocused();
  }
  await page.keyboard.press("Tab");
  await expect(
    navigation.getByRole("button", { name: "Obsidian, tema escuro" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    navigation.getByRole("button", { name: "Alabaster, tema claro" }),
  ).toBeFocused();

  await brand.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/");
  await page.goBack();
  await expect(page).toHaveURL("/?origem=teste");
});

test("a cápsula se mantém visível durante a rolagem em uma janela estreita", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 180 });
  await page.goto("/");
  const navigation = page.getByRole("navigation", {
    name: "Navegação principal",
  });

  await expect(
    navigation.getByRole("link", { name: "KuroTech BR" }),
  ).toBeVisible();
  const initialBackground = await navigation.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  );

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(0);
  await expect.poll(async () => (await navigation.boundingBox())?.y).toBe(16);
  await expect(navigation).not.toHaveCSS("background-color", initialBackground);

  await navigation.getByRole("button", { name: "Abrir menu" }).click();
  const dialog = page.getByRole("dialog", { name: "Menu" });
  const light = dialog.getByRole("button", { name: "Alabaster, tema claro" });
  await light.click();
  await expect(light).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("button", { name: "Fechar menu" }).click();
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
});

test("o catálogo de desenvolvimento não fica disponível em produção", async ({
  request,
}) => {
  const response = await request.get("/design-system");
  expect(response.status()).toBe(404);
});

test("o atalho ativo acompanha fragmentos, histórico e menu móvel", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/?jogo=valorant#radar-titulo");
  const nav = page.getByRole("navigation", { name: "Navegação principal" });
  const radar = nav.getByRole("link", { name: "Radar de Ofertas" });
  const games = nav.getByRole("link", { name: "Jogos" });
  await expect(radar).toHaveAttribute("aria-current", "location");
  await games.click();
  await expect(games).toHaveAttribute("aria-current", "location");
  await expect(radar).not.toHaveAttribute("aria-current", "location");
  await page.goBack();
  await expect(radar).toHaveAttribute("aria-current", "location");
  await expect(
    page.getByRole("heading", { name: "Radar de Ofertas", level: 2 }),
  ).toBeFocused();
  await page.goForward();
  await expect(games).toHaveAttribute("aria-current", "location");
  await expect(
    page.getByRole("heading", { name: "Qual jogo você quer rodar?", level: 2 }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "CS2", exact: true }),
  ).toBeFocused();
  await page.setViewportSize({ width: 375, height: 812 });
  await nav.getByRole("button", { name: "Abrir menu" }).click();
  await expect(games).toHaveAttribute("aria-current", "location");
  await expect(page.getByRole("dialog").locator("a[aria-current]")).toHaveCount(
    1,
  );
  await expect(page).toHaveURL("/?jogo=valorant#vitrine-titulo");
  await radar.click();
  await expect(
    page.getByRole("heading", { name: "Radar de Ofertas", level: 2 }),
  ).toBeFocused();
  await page.goBack();
  const title = page.getByRole("heading", {
    name: "Qual jogo você quer rodar?",
    level: 2,
  });
  await expect(title).toBeFocused();
  await expect(title).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "CS2", exact: true }),
  ).toBeFocused();
});

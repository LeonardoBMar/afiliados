import { expect, test, type Page } from "@playwright/test";

async function expectNoHorizontalOverflow(page: Page) {
  const { content, viewport } = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    viewport: innerWidth,
  }));
  expect(content).toBe(viewport);
}

test("abre o Modo Guiado como demonstração sem antecipar a recomendação", async ({
  page,
}) => {
  const response = await page.goto("/modo-guiado");
  expect(response?.status()).toBe(200);

  const main = page.getByRole("main");
  const title = main.getByRole("heading", { level: 1 });
  await expect(title).toHaveText("Encontre o PC para o seu uso");
  await expect(main.getByText("Demonstração", { exact: true })).toBeVisible();
  await expect(main.getByText(/como vai usar o PC/)).toBeVisible();

  const questions = main.getByRole("region", { name: "Suas preferências" });
  await expect(questions.getByRole("heading", { level: 2 })).toHaveText([
    "Para que você vai usar o PC?",
    "Qual é seu orçamento máximo?",
    "Como prefere comprar?",
  ]);
  await page.getByRole("radio", { name: "Jogar" }).press("Space");
  await expect(questions.getByRole("heading", { level: 2 })).toHaveText([
    "Para que você vai usar o PC?",
    "1. Qual é o seu jogo principal?",
    "2. Qual é seu orçamento máximo?",
    "3. O que você prefere em 1080p?",
    "Como prefere comprar?",
  ]);

  const result = main.getByRole("region", {
    name: "Sua configuração começa aqui",
  });
  await expect(result).toBeVisible();
  await expect(result.getByText(/preços no PIX/)).toBeVisible();
  await expect(result).not.toContainText(/R\$\s*\d|\d+\s*FPS/i);
  await expect(result.getByRole("link")).toHaveCount(0);

  const footer = page.getByRole("contentinfo");
  await expect(footer).toHaveCount(1);
  await expect(
    footer.getByRole("link", { name: "Privacidade" }),
  ).toHaveAttribute("href", "/privacidade");
  await expect(
    footer.getByRole("link", { name: "Transparência comercial" }),
  ).toHaveAttribute("href", "/transparencia");

  await page.goto("/");
  await expect(page.getByRole("contentinfo")).toHaveCount(1);
  await expect(
    page.getByRole("contentinfo").getByRole("heading", { name: "Plataforma" }),
  ).toBeVisible();
});

test("mostra o destino ativo na cápsula e organiza as áreas a partir de 1024 px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/modo-guiado");

  const navigation = page.getByRole("navigation", {
    name: "Navegação principal",
  });
  await expect(
    navigation.getByRole("link", { name: "KuroTech BR" }),
  ).toHaveAttribute("href", "/");
  const buildMenu = navigation.getByRole("button", { name: "Montar PC" });
  await expect(buildMenu).toHaveAttribute("aria-current", "location");
  await buildMenu.click();
  await expect(
    navigation.getByRole("link", { name: "Modo Guiado" }),
  ).toHaveAttribute("aria-current", "page");
  await page.keyboard.press("Escape");
  await expect(buildMenu).toBeFocused();

  const questions = page.getByRole("region", { name: "Suas preferências" });
  const result = page.getByRole("region", {
    name: "Sua configuração começa aqui",
  });
  const desktopQuestions = await questions.boundingBox();
  const desktopResult = await result.boundingBox();
  expect(desktopQuestions?.width).toBeCloseTo(483.3, 0);
  expect(desktopResult?.width).toBeCloseTo(692.7, 0);
  expect(desktopQuestions?.y).toBe(desktopResult?.y);

  for (const width of [1024, 1023, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const questionsBounds = await questions.boundingBox();
    const resultBounds = await result.boundingBox();
    if (!questionsBounds || !resultBounds) throw new Error("Áreas invisíveis");
    if (width === 1024) {
      expect(resultBounds.x).toBeGreaterThan(questionsBounds.x);
    } else {
      expect(questionsBounds.x).toBe(resultBounds.x);
      expect(questionsBounds.width).toBe(resultBounds.width);
      expect(resultBounds.y).toBeGreaterThan(
        questionsBounds.y + questionsBounds.height,
      );
    }
    await expectNoHorizontalOverflow(page);
  }
});

test("percorre a demonstração por teclado e restaura foco e tema no celular", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/modo-guiado");

  const skipLink = page.getByRole("link", { name: "Ir para o conteúdo" });
  const navigation = page.getByRole("navigation", {
    name: "Navegação principal",
  });
  const brand = navigation.getByRole("link", { name: "KuroTech BR" });
  const menu = navigation.getByRole("button", { name: "Abrir menu" });

  await page.keyboard.press("Tab");
  await expect(skipLink).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(brand).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    navigation.getByRole("button", { name: "Buscar peça..." }),
  ).toBeFocused();
  const build = navigation.getByRole("button", {
    name: "Minha Build",
  });
  await page.keyboard.press("Tab");
  await expect(build).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(menu).toBeFocused();
  await page.keyboard.press("Enter");

  const drawer = page.getByRole("dialog", { name: "Menu" });
  await expect(drawer).toBeVisible();
  await expect(drawer).toHaveCSS("transition-duration", "0s");
  await expect(
    drawer.getByRole("link", { name: "Radar de Ofertas" }),
  ).toHaveAttribute("href", "/#radar-titulo");
  await expect(
    drawer.getByRole("link", { name: "Como funciona" }),
  ).toHaveAttribute("href", "/como-funciona");
  await expect(
    drawer.getByRole("link", { name: "Modo Guiado" }),
  ).toHaveAttribute("aria-current", "page");

  await expect(
    drawer.getByRole("link", { name: "Modo Bancada" }),
  ).toHaveAttribute("href", "/bancada");
  const theme = drawer.getByRole("button", { name: "Alabaster, tema claro" });
  await expect(theme).toBeEnabled();
  await expect(
    drawer.getByRole("button", { name: "Fechar menu" }),
  ).toBeFocused();
  // O Alabaster é o último controle. Shift+Tab volta a ele sem sair do diálogo.
  await page.keyboard.press("Shift+Tab");
  await expect(theme).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(theme).toHaveAttribute("aria-pressed", "true");

  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(menu).toBeFocused();

  await page.keyboard.press("Enter");
  await drawer.getByRole("button", { name: "Minha Build" }).press("Enter");
  const buildPreview = page.getByRole("dialog", { name: "Minha Build" });
  await expect(drawer).toBeHidden();
  await expect(buildPreview).toContainText("Sua montagem está vazia.");
  await page.keyboard.press("Escape");
  await expect(buildPreview).toBeHidden();
  await expect(menu).toBeFocused();

  await page.reload();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await page.keyboard.press("Tab");
  await expect(skipLink).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio", { name: "Jogar" })).toBeFocused();
  await page.keyboard.press("Space");
  const firstGame = page.getByRole("radio", { name: "CS2 — Counter-Strike 2" });
  await expect(firstGame).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(firstGame).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("textbox", { name: "Teto do orçamento em reais" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("slider")).toBeFocused();
  for (const name of ["R$ 3 mil", "R$ 4 mil", "R$ 5 mil"]) {
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name })).toBeFocused();
  }
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio", { name: "Mais FPS" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByText("Está em dúvida?", { exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio", { name: "Comparar" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Encontrar meu PC" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Limpar respostas" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByText("Métricas da demonstração", { exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "KuroTech BR" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(footer.getByRole("link", { name: "Privacidade" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    footer.getByRole("link", { name: "Transparência comercial" }),
  ).toBeFocused();
  await expectNoHorizontalOverflow(page);
});

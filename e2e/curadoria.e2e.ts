import { expect, test } from "@playwright/test";

const sectionName = "Como funciona o KuroTech BR";

test("a Home explica as três etapas da curadoria mesmo sem JavaScript", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });

  try {
    await page.goto("/");
    const curation = page
      .getByRole("main")
      .getByRole("region", { name: sectionName });

    await expect(
      curation.getByRole("heading", { name: sectionName, level: 2 }),
    ).toBeVisible();
    const topics = [
      [
        "Configurações revisadas",
        "Avaliamos as peças em conjunto para cada perfil de jogo.",
      ],
      [
        "Preços conferidos",
        "Confira quando cada oferta foi verificada e compare os valores no PIX.",
      ],
      [
        "Compra nas lojas",
        "Você escolhe a oferta e finaliza a compra diretamente na loja.",
      ],
    ] as const;
    await expect(curation.getByRole("heading", { level: 3 })).toHaveText(
      topics.map(([title]) => title),
    );
    for (const [title, description] of topics) {
      const link = curation.getByRole("link", { name: title });
      await expect(link.getByText(description, { exact: true })).toBeVisible();
      await expect(link).toHaveAccessibleName(`${title} ${description}`);
    }
  } finally {
    await page.close();
  }
});

test("os links da curadoria abrem a seção correspondente da metodologia pelo teclado", async ({
  page,
}) => {
  const destinations = [
    ["Configurações revisadas", "Como escolhemos", "como-escolhemos"],
    ["Preços conferidos", "Como comparamos preços", "precos"],
    ["Compra nas lojas", "Compra nas lojas", "compras-nas-lojas"],
  ] as const;

  await page.goto("/");
  const curation = page.getByRole("region", { name: sectionName });
  await expect(curation.getByRole("link")).toHaveCount(destinations.length);
  const nav = page.getByRole("navigation", { name: "Navegação principal" });
  const shortcut = nav.getByRole("link", {
    name: "Como funciona",
    exact: true,
  });
  await shortcut.click();
  await expect(shortcut).toHaveAttribute("aria-current", "location");
  await expect(curation.getByRole("heading", { level: 2 })).toBeFocused();

  for (const [linkName, headingName, target] of destinations) {
    await page.keyboard.press("Tab");

    const link = curation.getByRole("link", { name: linkName });
    await expect(link).toBeFocused();
    await expect(link).toHaveCSS("outline-style", "solid");
    await page.keyboard.press("Enter");

    const heading = page.getByRole("heading", { name: headingName, level: 2 });
    const header = page.getByRole("banner");
    await expect(page).toHaveURL(`/como-funciona#${target}`);
    await expect(heading).toBeFocused();
    await expect(heading).toBeInViewport();
    const headerBox = await header.boundingBox();
    expect(headerBox).not.toBeNull();
    if (!headerBox) throw new Error("Cabeçalho fora da página");
    expect((await heading.boundingBox())?.y).toBeGreaterThanOrEqual(
      headerBox.y + headerBox.height,
    );

    await page.goBack();
    await expect(shortcut).toHaveAttribute("aria-current", "location");
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport();
  }
});

test("os blocos de curadoria mantêm ícones e texto legíveis nos dois temas sem rolagem lateral", async ({
  page,
}) => {
  await page.goto("/");
  const curation = page.getByRole("region", { name: sectionName });
  const links = curation.getByRole("link");

  for (const theme of ["Obsidian, tema escuro", "Alabaster, tema claro"]) {
    await page.setViewportSize({ width: 1440, height: 900 });
    const toggle = page.getByRole("button", { name: theme });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");

    const layouts = [
      [1440, 1],
      [768, 2],
      [320, 3],
    ] as const;

    for (const [width, rows] of layouts) {
      await page.setViewportSize({ width, height: 900 });
      const positions = await Promise.all(
        (await links.all()).map(async (link) => {
          await expect(link.locator('svg[aria-hidden="true"]')).toBeVisible();
          return link.evaluate((element) => ({
            top: element.getBoundingClientRect().top,
            fits: element.scrollWidth === element.clientWidth,
          }));
        }),
      );

      expect(new Set(positions.map(({ top }) => top)).size, `${width} px`).toBe(
        rows,
      );
      expect(
        positions.every(({ fits }) => fits),
        `${width} px`,
      ).toBe(true);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
    }
  }
});

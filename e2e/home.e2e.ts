import { expect, test, type Page } from "@playwright/test";

async function selectTheme(page: Page, theme: string) {
  await page.setViewportSize({ width: 1440, height: 900 });
  const nav = page.getByRole("navigation", { name: "Navegação principal" });
  const toggle = nav.getByRole("button", { name: theme });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
}

test("a Home apresenta a proposta e compara os modos indisponíveis sem controles inoperantes", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });

  try {
    await page.goto("/");

    const content = page.getByRole("main");
    const title = content.getByRole("heading", {
      level: 1,
      name: "Escolha as peças do seu primeiro PC gamer",
    });
    const support = content.getByText(
      "Informe o jogo e seu orçamento para encontrar uma configuração de torre para jogar em 1080p",
      { exact: true },
    );
    const modes = content.getByRole("region", {
      name: "Como você quer montar seu PC?",
    });

    await expect(title).toBeVisible();
    await expect(support).toBeVisible();
    await expect(
      content.getByText(/O orçamento cobre só as peças da torre/),
    ).toBeVisible();
    await expect(modes.getByRole("heading", { level: 3 })).toHaveText([
      "Modo Guiado",
      "Modo Bancada",
    ]);
    await expect(modes.getByRole("link")).toHaveCount(0);
    await expect(modes.getByRole("button")).toHaveCount(0);
    await expect(content.getByRole("searchbox")).toHaveCount(0);
    await expect(
      modes.getByText("Os modos de montagem ainda estão em desenvolvimento."),
    ).toBeVisible();

    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "Ir para o conteúdo" }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(content).toBeFocused();
  } finally {
    await page.close();
  }
});

test("a chamada e os modos se ajustam aos dois temas sem rolagem horizontal", async ({
  page,
}) => {
  const title = page.getByRole("heading", { level: 1 });
  const guided = page.getByRole("heading", { name: "Modo Guiado", level: 3 });
  const bench = page.getByRole("heading", { name: "Modo Bancada", level: 3 });

  await page.goto("/");

  for (const theme of ["Obsidian, tema escuro", "Alabaster, tema claro"]) {
    await selectTheme(page, theme);

    for (const width of [1440, 768, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(title).toHaveCSS(
        "font-size",
        width === 320 ? "32px" : "56px",
      );
      expect((await title.boundingBox())?.width).toBeLessThanOrEqual(768);

      const first = await guided.boundingBox();
      const second = await bench.boundingBox();
      if (width === 320) {
        expect(second?.y).toBeGreaterThan(first?.y ?? 0);
      } else {
        expect(second?.y).toBe(first?.y);
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }
  }
});

test("a cápsula e as seções da Home mantêm as mesmas margens nos dois temas", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Navegação principal" });
  const content = page.getByRole("main");
  for (const theme of ["Obsidian, tema escuro", "Alabaster, tema claro"]) {
    await selectTheme(page, theme);
    for (const width of [320, 375, 430, 768, 1366, 1440, 1920, 2560]) {
      await page.setViewportSize({ width, height: 900 });
      const bounds = await nav.boundingBox();
      for (const name of [
        "Como você quer montar seu PC?",
        "Qual jogo você quer rodar?",
        "Radar de Ofertas",
        "Como funciona o KuroTech BR",
      ]) {
        const region = content.getByRole("region", { name, exact: true });
        const box = await region.boundingBox();
        expect(box?.x, theme + " " + width + " " + name).toBe(bounds?.x);
        expect(box?.width).toBe(bounds?.width);
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
    }
  }
  expect(errors).toEqual([]);
});

test("a chamada da Home leva pelo teclado à escolha do jogo", async ({
  page,
}) => {
  await page.goto("/");
  const explore = page
    .getByRole("main")
    .getByRole("link", { name: "Explorar por jogo" });
  await expect(explore).toBeVisible();
  await explore.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Qual jogo você quer rodar?" }),
  ).toBeFocused();
  const cs2 = page.getByRole("button", { name: "CS2", exact: true });
  await expect(cs2).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(
    page
      .getByRole("navigation", { name: "Navegação principal" })
      .getByRole("link", { name: "Jogos" }),
  ).toHaveAttribute("aria-current", "location");
  await expect(cs2).toBeFocused();
});

import { expect, test } from "@playwright/test";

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
    await page.setViewportSize({ width: 1440, height: 900 });
    const toggle = page.getByRole("button", { name: theme });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");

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

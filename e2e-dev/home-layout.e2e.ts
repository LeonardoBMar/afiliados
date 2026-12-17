import { expect, test } from "@playwright/test";

for (const name of ["Qual jogo você quer rodar?", "Radar de Ofertas"]) {
  test(`código de modelo sem espaços cabe em 320 px na seção “${name}”`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });

    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto("/");
    const card = page
      .getByRole("region", { name })
      .getByRole("article")
      .first();
    const title = card.getByRole("heading", { level: 3 });

    // Aguarda a hidratação do limite Suspense desta seção antes de alterar o DOM.
    await expect(title).toBeVisible();
    await expect
      .poll(() =>
        title.evaluate((node) =>
          Object.keys(node).some((key) => key.startsWith("__reactFiber$")),
        ),
      )
      .toBe(true);

    // Variar só o texto visível mantém a mesma grade das duas seções.
    await title.evaluate((node) => {
      node.textContent = "RX8900XTREMEOCEDITIONDUALFAN40960";
    });
    expect(
      await title.evaluate((node) => node.scrollWidth <= node.clientWidth),
    ).toBe(true);
    expect(
      await card.evaluate((node) => node.scrollWidth <= node.clientWidth),
    ).toBe(true);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320);
    expect(errors).toEqual([]);
  });
}

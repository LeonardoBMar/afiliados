import { expect, test } from "@playwright/test";

const longCode = "RX8900XTREMEOCEDITIONDUALFAN40960";

const cases = [
  {
    name: "Qual jogo você quer rodar?",
    url: "/?vitrineCenario=long-title",
  },
  {
    name: "Radar de Ofertas",
    url: "/design-system/radar?cenario=long-title",
  },
] as const;

for (const { name, url } of cases) {
  test(`código de modelo sem espaços cabe em 320 px na seção “${name}”`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });

    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto(url);
    const card = page
      .getByRole("region", { name })
      .getByRole("article")
      .first();
    const title = card.getByRole("heading", { level: 3 });

    await expect(title).toHaveText(longCode);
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

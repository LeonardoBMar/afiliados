import { expect, test } from "@playwright/test";

test("o catálogo apresenta o cartão de destaque com a superfície do tema ativo", async ({
  page,
}) => {
  await page.goto("/design-system#componentes");

  const navigation = page.getByRole("navigation", { name: "Catálogo" });
  const card = page.getByRole("article", { name: "Cartão de produto" });
  for (const theme of ["Obsidian, tema escuro", "Alabaster, tema claro"]) {
    const control = navigation.getByRole("button", { name: theme });
    await control.click();
    await expect(control).toHaveAttribute("aria-pressed", "true");
    await expect(card).toBeVisible();

    const expectedSurface = await page.evaluate(() => {
      const swatch = document.createElement("div");
      swatch.style.backgroundColor = "var(--surface-container-high)";
      document.body.append(swatch);
      const surface = getComputedStyle(swatch).backgroundColor;
      swatch.remove();
      return surface;
    });
    await expect(card).toHaveCSS("background-color", expectedSurface);
  }
});

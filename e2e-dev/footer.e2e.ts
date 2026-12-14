import { expect, test } from "@playwright/test";

test("o catálogo demonstra o rodapé compacto do Modo Guiado e do Modo Bancada", async ({
  page,
}) => {
  await page.goto("/design-system");
  await page
    .getByRole("navigation", { name: "Catálogo" })
    .getByRole("link", { name: "Rodapés" })
    .click();
  await expect(page).toHaveURL(/#rodapes$/);
  await page.setViewportSize({ width: 320, height: 720 });

  const full = page.getByRole("region", { name: "Rodapé completo" });
  const compact = page.getByRole("region", { name: "Rodapé compacto" });
  const brand = compact.getByRole("link", { name: "KuroTech BR" });
  const privacy = compact.getByRole("link", { name: "Privacidade" });
  const transparency = compact.getByRole("link", {
    name: "Transparência comercial",
  });
  const light = page.getByRole("button", { name: "Alabaster, tema claro" });

  await expect(compact.getByText("Modo Guiado e Modo Bancada")).toBeVisible();
  await expect(full.getByText("Preços em R$ · PIX à vista")).toBeVisible();
  await expect(compact.getByText("Preços em R$ · PIX à vista")).toHaveCount(0);
  await expect(compact.getByText(/© \d{4} KuroTech BR/)).toBeVisible();
  await expect(brand).toHaveAttribute("href", "/");

  await light.click();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await brand.focus();
  await page.keyboard.press("Tab");
  await expect(privacy).toBeFocused();
  await expect(privacy).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Tab");
  await expect(transparency).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/transparencia");
  await expect(
    page.getByRole("heading", { level: 1, name: "Transparência" }),
  ).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/design-system#rodapes$/);
  await privacy.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/privacidade");
  await expect(
    page.getByRole("heading", { level: 1, name: "Privacidade" }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
});

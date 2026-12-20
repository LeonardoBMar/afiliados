import { expect, test } from "@playwright/test";

test("o build público mantém a demonstração e seus controles fora das rotas ativas", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Minha Build", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator("[data-build-panel]")).toHaveCount(0);
  const response = await page.goto("/design-system/minha-build");
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("button", { name: "Adicionar SSD NVMe" }),
  ).toHaveCount(0);
});

import { expect, test } from "@playwright/test";
test("Home e Busca compartilham o campo e guardam apenas consultas enviadas", async ({
  page,
}) => {
  await page.goto("/");
  const field = page.getByRole("combobox", {
    name: "Buscar produtos ou jogos",
  });
  await expect(field).toBeEditable();
  await page.keyboard.press("Control+k");
  await expect(field).toBeFocused();
  await expect(
    page.getByRole("link", { name: "Explorar todos os produtos" }),
  ).toBeVisible();
  await field.fill("RTX4060");
  await expect(page.getByRole("option").first()).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("kurotech:recent-searches")),
  ).toBeNull();
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await field.press("Enter");
  await expect(page).toHaveURL(/busca\?q=RTX4060$/);
  await page
    .getByRole("button", { name: "Buscar peça...", exact: true })
    .click();
  await expect(field).toBeFocused();
  await page.getByRole("button", { name: "Limpar pesquisa" }).click();
  await expect(
    page.getByRole("link", { name: "RTX4060", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Limpar buscas" }).click();
  await page.getByRole("button", { name: "Confirmar limpeza" }).click();
  await expect(
    page.getByRole("link", { name: "RTX4060", exact: true }),
  ).toHaveCount(0);
  expect(
    await page.evaluate(() => localStorage.getItem("kurotech:recent-searches")),
  ).toBeNull();
});

test("o diálogo respeita outra camada, foco, Escape, Voltar e armazenamento bloqueado", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("bloqueado", "SecurityError");
      },
    });
  });
  await page.goto("/");
  const hero = page.getByRole("button", {
    name: "Buscar produtos ou jogos...",
  });
  await hero.click();
  const modal = page.getByRole("dialog", { name: "Busca de produtos" });
  const field = modal.getByRole("combobox");
  await expect(field).toBeFocused();
  await expect(modal).toHaveCSS("height", "600px");
  await page.keyboard.press("Escape");
  await expect(hero).toBeFocused();
  await page.goto("/modo-guiado");
  const trigger = page.getByRole("button", { name: "Buscar peça..." });
  await trigger.click();
  await expect(field).toBeFocused();
  await page.goBack();
  await expect(trigger).toBeFocused();
  await page.getByRole("button", { name: "Abrir menu" }).click();
  await page.keyboard.press("Control+k");
  await expect(modal).not.toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.keyboard.press("Meta+k");
  await field.fill("mouse");
  await field.press("Enter");
  await expect(page).toHaveURL(/busca\?q=mouse$/);
});

test("uma busca aberta reflete a limpeza feita em outra aba", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem("kurotech:recent-searches", '["memória ddr5"]'),
  );
  await page.getByRole("combobox").click();
  const recent = page.getByRole("link", { name: "memória ddr5" });
  await expect(recent).toBeVisible();
  const other = await context.newPage();
  await other.goto("/privacidade");
  await other.getByRole("button", { name: "Limpar buscas" }).click();
  await other.getByRole("button", { name: "Confirmar limpeza" }).click();
  await expect(other.getByText("Buscas apagadas.")).toBeVisible();
  await expect(recent).toHaveCount(0);
});

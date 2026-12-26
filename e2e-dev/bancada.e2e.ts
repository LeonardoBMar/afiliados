import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";
import { test } from "./local-commerce";
import type { Page } from "@playwright/test";
function restore(page: Page, models: string[]) {
  return page.addInitScript((ids) => {
    localStorage.setItem(
      "kurotech:minha-build",
      JSON.stringify({
        formatVersion: 1,
        editRevision: 1,
        updatedAt: "2026-04-20T10:00:00.000Z",
        budgetCents: 450000,
        items: ids.map((modelId) => ({
          kind: "component",
          modelId,
          mode: modelId === "motherboard" ? "reuse" : "buy",
          quantity: modelId === "flux-d32" ? 3 : 1,
        })),
      }),
    );
  }, models);
}
test("Bancada vazia oferece posições e acesso ao Guiado", async ({ page }) => {
  await page.goto("/bancada");
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: /Modo Guiado/ })).toHaveAttribute(
    "href",
    "/modo-guiado",
  );
  await main.getByRole("link", { name: "Escolher Processador" }).click();
  await expect(page).toHaveURL(/busca\?categoria=cpu/);
});
test("Bancada recupera a montagem e explica uma única ocorrência de slots", async ({
  page,
}) => {
  await restore(page, ["motherboard", "flux-d32"]);
  await page.goto("/bancada");
  await expect(
    page.getByRole("main").getByText("Já possuo", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/1 conflito ·/)).toBeVisible();
  await page.getByRole("button", { name: /Diagnóstico da montagem/ }).click();
  const panel = page.getByRole("dialog", { name: "Diagnóstico da montagem" });
  await expect(panel.getByText(/precisa de 6 slots/)).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(panel).not.toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.reload();
  await expect(page.getByText(/1 conflito ·/)).toBeVisible();
});
test("Bancada móvel abre a ficha pelo teclado e restaura o foco", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await restore(page, ["cpu", "motherboard", "storage"]);
  await page.goto("/bancada");
  await expect(
    page.getByText("Vídeo integrado", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Cooler incluído", { exact: true }),
  ).toBeVisible();
  await page.getByText("Ir para componente").click();
  await expect(
    page.getByRole("link", { name: "Cooler · Incluído" }),
  ).toBeVisible();
  await page.getByText("Ir para componente").click();
  const trigger = page.getByRole("button", { name: /Visão rápida de/ }).first();
  await trigger.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Ver detalhes completos" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});
test("Bancada mantém a peça e recupera os preços após falha de rede", async ({
  page,
}) => {
  await restore(page, ["storage"]);
  await page.route("**/bancada", (route) =>
    route.request().method() === "POST"
      ? route.abort("failed")
      : route.continue(),
  );
  await page.goto("/bancada");
  await expect(page.getByText(/Preços indisponíveis/)).toBeVisible();
  await expect(page.getByText(/Item 1 · Qtd. 1/)).toBeVisible();
  await page.unroute("**/bancada");
  await page.getByRole("button", { name: "Conferir novamente" }).click();
  await expect(
    page.getByRole("button", { name: /Visão rápida de SSD/ }),
  ).toBeVisible();
});

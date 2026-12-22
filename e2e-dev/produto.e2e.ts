import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const path = "/produto/gpu-4060";

test("abre e recarrega o modelo diretamente sem estado da Busca", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto(path);
  await expect(page).toHaveTitle("GeForce RTX 4060 | KuroTech BR");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  await expect(
    page.getByRole("heading", { level: 1, name: "GeForce RTX 4060" }),
  ).toBeVisible();
  await expect(page.getByText("Catálogo simulado")).toBeVisible();
  await expect(page.getByRole("region", { name: "Ofertas" })).toContainText(
    /1\.849,00/,
  );
  await expect(
    page.getByRole("region", { name: "Ficha técnica" }),
  ).toContainText("ASUS");
  const image = page.getByRole("region", { name: "Galeria" }).locator("img");
  await expect
    .poll(() =>
      image.evaluate((node) =>
        node instanceof HTMLImageElement ? node.naturalWidth : 0,
      ),
    )
    .toBeGreaterThan(0);
  await page.reload();
  await expect(page.getByText("Em estoque", { exact: true })).toBeVisible();
  expect(
    (await new AxeBuilder({ page }).include("main").analyze()).violations,
  ).toEqual([]);
  await expect(page.getByRole("contentinfo")).toBeVisible();
  expect(errors).toEqual([]);
});

test("separa ausência de falha e recupera o mesmo modelo", async ({ page }) => {
  await page.goto("/produto/%20gpu-4060");
  await expect(
    page.getByRole("heading", { name: "Produto não encontrado" }),
  ).toBeVisible();
  await expect(page.getByRole("main")).not.toContainText("GeForce");
  await page.goto("/produto/inexistente");
  await expect(
    page.getByRole("heading", { name: "Produto não encontrado" }),
  ).toBeVisible();
  await expect(
    page.getByRole("main").getByRole("link", { name: "Ir para a busca" }),
  ).toHaveAttribute("href", "/busca");
  await page.goto(path + "?cenario=falha");
  const retry = page.getByRole("link", { name: "Tentar novamente" });
  await retry.focus();
  await retry.press("Enter");
  await expect(page).toHaveURL(new RegExp(path + "$"));
  await expect(page.getByText("Em estoque", { exact: true })).toBeVisible();
});

test("mantém a ficha sem preço para produto sem estoque e sinaliza imagem ausente", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto(path + "?cenario=sem-estoque");
  await expect(
    page.getByRole("heading", { name: "GeForce RTX 4060" }),
  ).toBeVisible();
  await expect(page.getByRole("region", { name: "Ofertas" })).toContainText(
    "Sem oferta disponível",
  );
  await expect(page.getByRole("main")).not.toContainText("R$");
  await page.goto(path + "?cenario=sem-imagem");
  await expect(page.getByText("Imagem indisponível")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});

import { expect, test } from "@playwright/test";
import { searchMetricsKey } from "../src/lib/search-storage-keys";

test("variante e recarga preservam apenas na aba original o retorno ao cartão em 320 px", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto("/busca?q=ssd&ordem=menor-preco");
  const card = page.getByRole("link", {
    name: /Armazenamento SSD NVMe · 1 TB/,
  });
  await card.click();
  await expect(page).toHaveURL(/\/produto\/storage\?retorno=/);
  await page.getByRole("link", { name: "2 TB", exact: true }).click();
  await expect(page).toHaveURL(/\/produto\/storage-2\?retorno=/);
  await page.reload();
  const other = await context.newPage();
  await other.goto(page.url());
  await expect(
    other.getByRole("link", { name: "Ir para a busca" }),
  ).toHaveAttribute("href", "/busca");
  await other.close();
  await page.bringToFront();
  await page.getByRole("link", { name: "Voltar à busca" }).click();
  await expect(card).toBeFocused();
  await expect(card).toBeInViewport();
  await expect(page.getByRole("combobox")).toHaveValue("ssd");
  expect(new URL(page.url()).searchParams.get("ordem")).toBe("menor-preco");
  expect(
    await page.evaluate(
      (key) => JSON.parse(sessionStorage.getItem(key) ?? "{}").counts?.detail,
      searchMetricsKey,
    ),
  ).toBe(1);
  expect(
    await page.evaluate(() => localStorage.getItem("kurotech:minha-build")),
  ).toBeNull();
});

test("link antigo abre o produto e mantém os filtros no retorno", async ({
  page,
}) => {
  await page.goto("/busca?q=RTX4060&item=gpu-4060&loja=loja-b");
  await expect(page).toHaveURL(/\/produto\/gpu-4060\?retorno=/);
  await page.getByRole("link", { name: "Voltar à busca" }).click();
  await expect(
    page.getByRole("link", {
      name: /ASUS • GPU GeForce RTX 4060/,
    }),
  ).toBeFocused();
  expect(new URL(page.url()).searchParams.get("loja")).toBe("loja-b");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("link", { name: "Voltar à busca" }),
  ).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("link", { name: /ASUS • GPU GeForce RTX 4060/ }),
  ).toBeFocused();
  await page.goto("/produto/gpu-4060?retorno=https://example.org");
  await expect(
    page.getByRole("link", { name: "Ir para a busca" }),
  ).toHaveAttribute("href", "/busca");
});

test("falha e nova tentativa preservam a origem do detalhe", async ({
  page,
}) => {
  await page.goto("/busca?q=ssd");
  const card = page.getByRole("link", {
    name: /Armazenamento SSD NVMe · 1 TB/,
  });
  await card.click();
  await expect(page).toHaveURL(/\/produto\/storage\?retorno=/);
  await page.getByRole("link", { name: "2 TB", exact: true }).click();
  await expect(page).toHaveURL(/\/produto\/storage-2\?retorno=/);
  const detail = new URL(page.url());
  detail.hash = "";
  await page.goto(`${detail}&cenario=falha`);
  const back = page.getByRole("link", { name: "Voltar à busca" });
  await expect(back).toHaveAttribute("href", "/busca?q=ssd#produto-0-storage");
  await page.getByRole("link", { name: "Tentar novamente" }).click();
  await expect(page).toHaveURL(detail.href);
  await back.click();
  await expect(card).toBeFocused();
});

test("o retorno só foca o cartão quando Enter já preserva os filtros", async ({
  page,
}) => {
  const scripts = Promise.withResolvers<void>();
  await page.route("**/*.js*", async (route) => {
    await scripts.promise;
    await route.continue();
  });
  const card = page.getByRole("link", { name: /ASUS • GPU GeForce RTX 4060/ });
  try {
    await page.goto("/busca?q=RTX4060&loja=loja-b#produto-0-gpu-4060", {
      waitUntil: "domcontentloaded",
    });
    await expect(card).toBeInViewport();
    await expect(card).not.toBeFocused();
  } finally {
    scripts.resolve();
  }
  await expect(card).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("link", { name: "Voltar à busca" }),
  ).toHaveAttribute("href", /loja=loja-b/);
});

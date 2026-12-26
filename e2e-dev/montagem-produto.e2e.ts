import { expect } from "@playwright/test";
import { test } from "./local-commerce";
import type { Page } from "@playwright/test";

function addProduct(page: Page) {
  return page.getByRole("button", { name: "Adicionar à Minha Build" });
}
function added(page: Page) {
  return page.getByRole("button", { name: /^Adicionado:/ });
}
function drawer(page: Page) {
  return page.getByRole("dialog", { name: "Minha Build" });
}
test("adiciona apenas o SSD de 2 TB e recupera a variante no painel", async ({
  page,
}) => {
  await page.goto("/produto/storage");
  await page.getByRole("link", { name: "2 TB", exact: true }).click();
  await expect(page).toHaveTitle(/2 TB/);
  await addProduct(page).dblclick();
  await expect(added(page)).toBeVisible();
  await page.getByRole("link", { name: "1 TB", exact: true }).click();
  await expect(addProduct(page)).toBeVisible();
  await page.goBack();
  await expect(added(page)).toBeVisible();
  await page.reload();
  await added(page).press("Enter");
  const panel = drawer(page);
  await expect(panel.getByRole("article")).toHaveCount(1);
  const item = panel.getByRole("article", { name: /2 TB/ });
  await expect(item).toBeFocused();
  await expect(item.getByRole("spinbutton")).toHaveValue("1");
  await expect(item).toContainText(/650,00/);
  await page.keyboard.press("Escape");
  await expect(added(page)).toBeFocused();
});

test(
  "guarda a alternativa do marketplace e a saída avulsa mantém a montagem",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.goto("/produto/quartz-g8?cenario=marketplace");
    await page.setViewportSize({ width: 320, height: 360 });
    const choice = page.getByRole("radio", {
      name: /Orbital Hardware.*Venda direta.*1.709,90/,
    });
    await choice.check();
    await addProduct(page).evaluate((el) =>
      el.scrollIntoView({ block: "center" }),
    );
    await addProduct(page).press("Enter");
    await expect(added(page)).toBeInViewport({ ratio: 1 });
    await expect(added(page)).toBeVisible();
    await expect(added(page)).toBeFocused();
    const bottom = await page
      .getByRole("banner")
      .evaluate((el) => el.getBoundingClientRect().bottom);
    await expect
      .poll(() => added(page).evaluate((el) => el.getBoundingClientRect().top))
      .toBeGreaterThanOrEqual(bottom);
    await page.reload();
    await added(page).click();
    await expect(drawer(page).getByRole("article")).toContainText(/1.709,90/);
    await page.keyboard.press("Escape");
    const before = await page.evaluate(() => JSON.stringify(localStorage));
    const popup = page.waitForEvent("popup");
    await page
      .getByRole("button", { name: /Simular compra/ })
      .first()
      .press("Enter");
    await (await popup).close();
    expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(
      before,
    );
  },
);

test("adiciona um kit sem preço como uma unidade mesmo sem armazenamento", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Bloqueado", "SecurityError");
      },
    });
  });
  await page.goto("/produto/flux-d32");
  await expect(page.getByRole("main")).toContainText("Sem oferta disponível");
  await addProduct(page).click();
  await added(page).click();
  const panel = drawer(page);
  await expect(panel).toContainText(
    "apenas enquanto esta página estiver aberta",
  );
  await expect(panel.getByRole("article")).toHaveCount(1);
  await expect(panel.getByRole("spinbutton")).toHaveValue("1");
  await expect(panel.getByRole("article")).toContainText("Sem oferta");
});
test("mantém o PC montado fora da montagem por peças", async ({ page }) => {
  await page.goto("/produto/atlas-g");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Atlas G");
  await expect(addProduct(page)).toHaveCount(0);
});
test("cancela durante atualização em outra aba, confirma e desfaz a substituição", async ({
  page,
  context,
}) => {
  await page.goto("/produto/gpu-4060");
  await addProduct(page).click();
  await expect(added(page)).toBeVisible();
  await page.getByRole("link", { name: "GeForce RTX 4060 Ti" }).click();
  await addProduct(page).click();
  const panel = drawer(page);
  const confirm = panel.getByRole("button", { name: "Confirmar alteração" });
  await expect(confirm).toBeEnabled();
  const other = await context.newPage();
  await other.goto("/produto/storage-2");
  const gate = Promise.withResolvers<void>();
  await page.route("**/produto/gpu-4060-ti", async (route) => {
    if (route.request().method() === "POST") await gate.promise;
    await route.continue();
  });
  try {
    await addProduct(other).click();
    await expect(added(other)).toBeVisible();
    await expect(confirm).toBeDisabled();
    await panel.getByRole("button", { name: "Cancelar" }).click();
    await expect(confirm).toHaveCount(0);
  } finally {
    gate.resolve();
    await page.unrouteAll({ behavior: "wait" });
  }
  await expect(panel.getByRole("article", { name: /2 TB/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(addProduct(page)).toBeEnabled();
  await addProduct(page).click();
  await confirm.click();
  await expect(panel.getByRole("article", { name: /4060 Ti/ })).toBeVisible();
  await panel.getByRole("button", { name: "Desfazer" }).click();
  await expect(panel.getByRole("article", { name: /4060 Ti/ })).toHaveCount(0);
  await expect(panel.getByRole("article", { name: /4060/ })).toBeVisible();
  await expect(panel.getByRole("article", { name: /2 TB/ })).toBeVisible();
});

test("recupera o foco da oferta quando outra aba adiciona o mesmo produto", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 360 });
  const other = await context.newPage();
  const path = "/produto/quartz-g8?cenario=marketplace";
  await other.goto(path);
  await page.goto(path);
  const option = page.getByRole("radio", { name: /Venda direta.*1.709,90/ });
  await option.focus();
  await expect(option).toBeFocused();
  await addProduct(other).click();
  await expect(added(page)).toBeFocused();
  await expect(added(page)).toBeInViewport({ ratio: 1 });
});

for (const scenario of ["sem-estoque", "vencida", "atual-estoque"]) {
  test(
    "mantém SSD pendente após recarregar com oferta " + scenario,
    async ({ page }) => {
      await page.goto("/produto/storage?cenario=" + scenario);
      await expect(page.getByRole("main")).toContainText(
        "Sem oferta disponível",
      );
      await addProduct(page).click();
      await expect(added(page)).toBeVisible();
      await page.reload();
      await added(page).click();
      await expect(drawer(page).getByRole("article")).toContainText(
        "Sem oferta",
      );
      await page.goto("/bancada");
      await expect(page.getByRole("table").getByText(/650,00/)).toBeVisible();
      await page.goto("/produto/storage");
      await added(page).click();
      await expect(drawer(page).getByRole("article")).toContainText(/650,00/);
    },
  );
}

test("cenário inválido de produto não interrompe a consulta da montagem salva", async ({
  page,
}) => {
  await page.goto("/produto/storage");
  await addProduct(page).click();
  await expect(added(page)).toBeVisible();
  await page.goto("/produto/gpu-4060?cenario=invalido");
  await expect(
    page.getByRole("heading", { name: "Produto não encontrado" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Minha Build 1 modelo" }).click();
  await expect(drawer(page).getByRole("article")).toContainText(/650,00/);
});

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator } from "@playwright/test";

async function expectFocusInside(panel: Locator) {
  await expect
    .poll(() => panel.evaluate((node) => node.contains(document.activeElement)))
    .toBe(true);
}

test("adiciona sem abrir, destaca o item, edita e recupera a montagem no desktop", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/design-system/minha-build");
  const panel = page.getByRole("dialog", { name: "Minha Build" });
  await page.getByRole("button", { name: "Adicionar SSD NVMe" }).click();
  await expect(panel).toBeHidden();
  const add = page.getByRole("button", { name: "Adicionado: SSD NVMe" });
  await expect(add).toBeVisible();
  await expect(page.getByRole("button", { name: "Desfazer" })).toBeVisible();
  await page.getByRole("button", { name: "Ver montagem" }).click();
  await expect(panel.getByRole("article", { name: /SSD NVMe/ })).toBeFocused();
  await expect(panel.getByRole("button", { name: "Desfazer" })).toBeVisible();
  await page.mouse.click(100, 160);
  await expect(panel).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Ver montagem" }),
  ).toBeFocused();
  await add.click();
  await expect(panel).toBeVisible();
  await expect(panel).toHaveCSS("width", "440px");
  const item = panel.getByRole("article", { name: /SSD NVMe/ });
  await expect(item).toHaveAttribute("data-highlighted", "true");
  await expect(item).toBeFocused();

  const quantity = item.getByRole("spinbutton");
  await quantity.fill("2");
  await item.getByRole("button", { name: /Atualizar quantidade/ }).click();
  await expect(panel).toContainText("Montagem atualizada");
  await expectFocusInside(panel);
  await expect(quantity).toHaveValue("2");
  await panel.getByRole("button", { name: "Fechar Minha Build" }).click();
  await expect(add).toBeFocused();
  await page.reload();
  await page.getByRole("button", { name: "Minha Build 1 modelo" }).click();
  await expect(quantity).toHaveValue("2");

  await item.getByRole("button", { name: /Remover SSD/ }).click();
  await expect(panel).toContainText("Sua montagem está vazia.");
  await expectFocusInside(panel);
  await panel.getByRole("button", { name: "Desfazer" }).click();
  await expect(item).toBeVisible();
  await panel.getByRole("button", { name: "Limpar montagem" }).click();
  await expect(panel).toContainText("Remover 1 modelo");
  await panel.getByRole("button", { name: "Confirmar limpeza" }).click();
  await expect(panel).toContainText("Sua montagem está vazia.");
  await expectFocusInside(panel);
  await panel.getByRole("link", { name: "Encontrar meu PC ideal" }).click();
  await expect(page).toHaveURL(/\/modo-guiado/);
  await expect(panel).toBeHidden();
});

test("menu móvel e Voltar mantêm uma camada ativa e preservam a origem", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await page.goto("/design-system/minha-build?origem=teste");
  const menu = page.getByRole("button", { name: "Abrir menu" });
  await menu.click();
  const drawer = page.getByRole("dialog", { name: "Menu" });
  await drawer
    .getByRole("button", { name: "Minha Build", exact: true })
    .click();
  await expect(drawer).toBeHidden();
  const panel = page.getByRole("dialog", { name: "Minha Build" });
  await expect(panel).toHaveCSS("width", "375px");
  const axe = await new AxeBuilder({ page })
    .include("[data-build-panel]")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
  await page.goBack();
  await expect(panel).toBeHidden();
  await expect(menu).toBeFocused();
  await expect(page).toHaveURL("/design-system/minha-build?origem=teste");
  await page.goForward();
  await page.getByRole("button", { name: "Minha Build", exact: true }).click();
  await expect(panel).toBeVisible();
  await page.goBack();
  await expect(panel).toBeHidden();
});

test("explica o impacto antes de trocar o processador e permite cancelar", async ({
  page,
}) => {
  await page.goto("/design-system/minha-build");
  await page.getByRole("button", { name: /Adicionar Processador A/ }).click();
  const addB = page.getByRole("button", { name: /Adicionar Processador B/ });
  await addB.click();
  const panel = page.getByRole("dialog", { name: "Minha Build" });
  await expect(panel).toContainText(/Processador A.*Processador B/);
  await expect(panel).toContainText("Diferença estimada");
  await expect(panel).toContainText("Subtotal conhecido");
  await panel.getByRole("button", { name: "Cancelar" }).click();
  await expect(
    panel.getByRole("article", { name: /Processador A/ }),
  ).toBeVisible();
  await expectFocusInside(panel);
  await page.keyboard.press("Escape");
  await expect(addB).toBeFocused();
  await addB.click();
  await panel.getByRole("button", { name: "Confirmar alteração" }).click();
  await expect(
    panel.getByRole("article", { name: /Processador B/ }),
  ).toBeVisible();
  await expect(panel.getByRole("article")).toHaveCount(1);
  await panel.getByRole("button", { name: "Continuar explorando" }).click();
  await expect(panel).toBeHidden();
  await expect(
    page.getByRole("button", { name: /Adicionado: Processador B/ }),
  ).toBeFocused();
});

test("preserva o rascunho e pede confirmação se outra aba mudar a quantidade", async ({
  page,
  context,
}) => {
  await page.goto("/design-system/minha-build");
  await page.getByRole("button", { name: "Adicionar SSD NVMe" }).click();
  await page.getByRole("button", { name: "Adicionado: SSD NVMe" }).click();
  const panel = page.getByRole("dialog", { name: "Minha Build" });
  await panel.getByRole("spinbutton").fill("3");
  const other = await context.newPage();
  await other.goto("/design-system/minha-build");
  await other.getByRole("button", { name: "Adicionado: SSD NVMe" }).click();
  await other.getByRole("spinbutton").fill("2");
  await other.getByRole("button", { name: /Atualizar quantidade/ }).click();
  await expect(other.getByRole("dialog")).toContainText("Montagem atualizada");
  await expect(panel.getByRole("spinbutton")).toHaveValue("3");
  await panel.getByRole("button", { name: /Atualizar quantidade/ }).click();
  await expect(panel).toContainText("Quantidade de 2 para 3");
  await panel.getByRole("button", { name: "Cancelar" }).click();
  await expect(panel.getByRole("spinbutton")).toHaveValue("2");
});

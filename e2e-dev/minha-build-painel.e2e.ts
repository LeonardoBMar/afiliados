import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator } from "@playwright/test";

async function expectFocusInside(panel: Locator) {
  await expect
    .poll(() => panel.evaluate((node) => node.contains(document.activeElement)))
    .toBe(true);
}

test(
  "E2E-11 @panel-edit adiciona sem abrir, destaca o item, edita e recupera a montagem no desktop",
  { tag: "@smoke" },
  async ({ page, context }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/design-system/minha-build");
    const panel = page.getByRole("dialog", { name: "Minha Build" });
    await page.getByRole("button", { name: "Adicionar SSD NVMe" }).click();
    await expect(panel).toBeHidden();
    const add = page.getByRole("button", { name: "Adicionado: SSD NVMe" });
    await expect(add).toBeVisible();
    await expect(page.getByRole("button", { name: "Desfazer" })).toBeVisible();
    await page.getByRole("button", { name: "Ver montagem" }).click();
    await expect(
      panel.getByRole("article", { name: /SSD NVMe/ }),
    ).toBeFocused();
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
    await expect(item).toContainText(/R\$\s*650,00/);
    await quantity.fill("2");
    await item.getByRole("button", { name: /Atualizar quantidade/ }).click();
    await expect(panel).toContainText("Montagem atualizada");
    await expectFocusInside(panel);
    await expect(quantity).toHaveValue("2");
    await panel.getByRole("button", { name: "Fechar Minha Build" }).click();
    await expect(add).toBeFocused();
    await page.close();
    page = await context.newPage();
    await page.goto("/");
    await page.getByRole("button", { name: "Minha Build 1 modelo" }).click();
    const resumed = page.getByRole("dialog", { name: "Minha Build" });
    const disk = resumed.getByRole("article", { name: /SSD NVMe/ });
    await expect(disk.getByRole("spinbutton")).toHaveValue("2");
    await expect(disk).toContainText("Sem oferta");
    await expect(resumed).not.toContainText("650,00");

    await disk.getByRole("button", { name: /Remover SSD/ }).click();
    await expect(resumed).toContainText("Sua montagem está vazia.");
    await expectFocusInside(resumed);
    await resumed.getByRole("button", { name: "Desfazer" }).click();
    await expect(disk).toBeVisible();
    await resumed.getByRole("button", { name: "Limpar montagem" }).click();
    await expect(resumed).toContainText("Remover 1 modelo");
    await resumed.getByRole("button", { name: "Confirmar limpeza" }).click();
    await expect(resumed).toContainText("Sua montagem está vazia.");
    await expectFocusInside(resumed);
    await resumed.getByRole("link", { name: "Encontrar meu PC ideal" }).click();
    await expect(page).toHaveURL(/\/modo-guiado/);
    await expect(resumed).toBeHidden();
  },
);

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

test(
  "E2E-12 @quantity-conflict preserva o rascunho e pede confirmação se outra aba mudar a quantidade",
  { tag: "@smoke" },
  async ({ page, context }) => {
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
    await expect(other.getByRole("dialog")).toContainText(
      "Montagem atualizada",
    );
    await expect(panel.getByRole("spinbutton")).toHaveValue("3");
    await panel.getByRole("button", { name: /Atualizar quantidade/ }).click();
    await expect(panel).toContainText("Quantidade de 2 para 3");
    await panel.getByRole("button", { name: "Cancelar" }).click();
    await expect(panel.getByRole("spinbutton")).toHaveValue("2");
  },
);

test(
  "E2E-12 @stale-undo duas abas preservam adições e revisam limpeza e desfazer desatualizados",
  { tag: "@smoke" },
  async ({ page, context }) => {
    const other = await context.newPage();
    await Promise.all(
      [page, other].map((tab) => tab.goto("/design-system/minha-build")),
    );
    await Promise.all([
      page.getByRole("button", { name: "Adicionar SSD NVMe" }).click(),
      other.getByRole("button", { name: "Adicionar Memória DDR4" }).click(),
    ]);
    await page.getByRole("button", { name: "Minha Build 2 modelos" }).click();
    const panel = page.getByRole("dialog", { name: "Minha Build" });
    await panel.getByRole("button", { name: "Limpar montagem" }).click();
    await expect(panel).toContainText("Remover 2 modelos");
    await other
      .getByRole("button", { name: "Adicionar Processador A" })
      .click();
    await expect(
      other.getByRole("button", { name: "Minha Build 3 modelos" }),
    ).toBeVisible();
    await panel.getByRole("button", { name: "Confirmar limpeza" }).click();
    await expect(panel).toContainText("Remover 3 modelos");
    await panel.getByRole("button", { name: "Cancelar" }).click();
    await expect(panel.getByRole("article")).toHaveCount(3);
    await panel.getByRole("button", { name: /Remover SSD/ }).click();
    const undo = panel.getByRole("button", { name: "Desfazer" });
    await undo.focus();
    await other
      .getByRole("button", { name: "Adicionar Vector M2 Wireless" })
      .click();
    await expect(
      panel.getByRole("article", { name: /Vector M2/ }),
    ).toBeVisible();
    await expect(undo).toHaveCount(0);
    await expect(panel).toContainText("Não foi possível desfazer");
    await expect(panel.getByRole("article")).toHaveCount(3);
    await expect(panel.getByRole("article", { name: /SSD/ })).toHaveCount(0);
    await expect(
      other.getByRole("button", { name: "Adicionado: Vector M2 Wireless" }),
    ).toBeVisible();
  },
);

test(
  "E2E-12 @concurrent-price preserva a adição iniciada antes da atualização de preços da outra aba",
  { tag: "@smoke" },
  async ({ page, context }) => {
    const other = await context.newPage();
    const demo = "/design-system/minha-build";
    await Promise.all([page.goto(demo), other.goto(demo)]);
    const memory = other.getByRole("button", {
      name: "Adicionar Memória DDR4",
    });
    const ssd = page.getByRole("button", { name: "Adicionar SSD NVMe" });
    await expect(memory).toBeEnabled();
    await expect(ssd).toBeEnabled();
    const hold = Promise.withResolvers<void>();
    await other.route("**/design-system/minha-build*", async (route) => {
      if (route.request().method() === "POST") await hold.promise;
      await route.continue();
    });
    try {
      await memory.hover();
      await other.mouse.down();
      const loading = other.waitForRequest(
        (request) => request.method() === "POST",
      );
      await ssd.click();
      await loading;
      await expect(
        other.getByRole("button", { name: "Adicionar Processador A" }),
      ).toBeDisabled();
      await other.mouse.up();
      for (const tab of [page, other]) {
        await expect(
          tab.getByRole("button", { name: "Minha Build 2 modelos" }),
        ).toBeVisible();
      }
      expect(
        await page.evaluate(() =>
          JSON.parse(localStorage.getItem("kurotech:minha-build") ?? "null"),
        ),
      ).toMatchObject({
        editRevision: 2,
        items: [{ modelId: "storage" }, { modelId: "memory" }],
      });
    } finally {
      hold.resolve();
    }
  },
);

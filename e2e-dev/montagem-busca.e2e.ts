import { searchMetricsKey } from "../src/lib/search-storage-keys";
import { expect, test, type Page } from "@playwright/test";

function card(page: Page, id: string) {
  return page
    .locator("article")
    .filter({
      has: page.locator(
        `a[data-model-id="${id}"], a[href*="item=${id}&revisao="]`,
      ),
    })
    .first();
}
function action(page: Page, id: string) {
  return card(page, id).getByRole("button", { name: /Minha Build|Adicionado/ });
}
function drawer(page: Page) {
  return page.getByRole("dialog", { name: "Minha Build" });
}

test(
  "E2E-03 @search-undo adiciona uma vez, mantém a busca e desfaz pelo painel",
  { tag: "@smoke" },
  async ({ page }) => {
    const url = "/busca?q=ssd&estoque=1&ordem=nome";
    await page.goto(url);
    const button = action(page, "storage");
    await expect(button).toHaveText("+ Minha Build");
    await expect(button).toBeEnabled();
    await button.evaluate((element) =>
      element.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await button.focus();
    const scroll = await page.evaluate(() => window.scrollY);
    await button.evaluate((element) => {
      if (!(element instanceof HTMLButtonElement))
        throw new Error("Botão de montagem ausente");
      element.click();
      element.click();
    });
    await expect(button).toHaveText("Adicionado");
    await expect
      .poll(() =>
        page.evaluate(
          (key) => JSON.parse(sessionStorage.getItem(key) ?? "{}").counts,
          searchMetricsKey,
        ),
      )
      .toMatchObject({ addition: 1, filter: 1 });
    await expect(button).toBeFocused();
    await expect(page).toHaveURL(url);
    expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
    await expect(drawer(page)).toBeHidden();
    await expect(
      page.getByRole("button", { name: "Minha Build 1 modelo" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Ver montagem" }),
    ).toBeVisible();
    await expect(button).toBeEnabled();
    await button.press("Enter");
    const panel = drawer(page);
    const item = panel.getByRole("article", { name: /SSD NVMe/ });
    await expect(item).toBeFocused();
    await expect(item.getByRole("spinbutton")).toHaveValue("1");
    await expect(panel).toContainText(/R\$\s*650,00/);
    await panel.getByRole("button", { name: "Desfazer" }).click();
    await expect(panel).toContainText("Sua montagem está vazia.");
    await page.keyboard.press("Escape");
    await expect(button).toBeFocused();
    await expect(button).toHaveText("+ Minha Build");
  },
);

test("compara sem gravar, adiciona na tabela e volta ao mesmo modelo", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/busca?q=RTX4060");
  const choices = page.getByRole("checkbox", { name: /Comparar/ });
  await choices.first().check();
  await choices.last().check();
  await page.getByRole("button", { name: "Comparar", exact: true }).click();
  const table = page.getByRole("dialog", { name: "Comparar modelos" });
  const add = table.getByRole("button", { name: /Minha Build/ });
  await expect(add).toHaveCount(2);
  await add.last().click();
  const added = table.getByRole("button", { name: /Adicionado/ });
  await expect(table.getByRole("button", { name: "Desfazer" })).toBeVisible();
  await expect(added).toBeFocused();
  await expect(added).toBeInViewport({ ratio: 1 });
  await expect(added).toBeEnabled();
  await added.press("Enter");
  await expect(drawer(page)).toBeVisible();
  await page.goBack();
  await expect(added).toBeFocused();
  await expect(added).toBeInViewport({ ratio: 1 });
  await table.getByRole("button", { name: "Ver montagem" }).click();
  await expect(drawer(page).getByRole("article")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(
    table.getByRole("button", { name: "Ver montagem" }),
  ).toBeFocused();
  await table.getByRole("button", { name: "Desfazer" }).click();
  await expect(add).toHaveCount(2);
  await expect(add.last()).toBeFocused();
  await page.goBack();
  await expect(table).toBeHidden();
  await expect(action(page, "gpu-4060")).toHaveText("+ Minha Build");
});

test("restaura modelo sem preço e preserva edições de outra aba", async ({
  page,
  context,
}) => {
  await page.goto("/busca?q=memória");
  await action(page, "memory").click();
  await expect(action(page, "memory")).toHaveText("Adicionado");
  await page.reload();
  await expect(action(page, "memory")).toHaveText("Adicionado");
  const other = await context.newPage();
  await other.goto("/busca?q=mouse");
  await expect(
    other.getByRole("button", { name: "Minha Build 1 modelo" }),
  ).toBeVisible();
  await action(other, "vector-m2").click();
  await expect(action(other, "vector-m2")).toHaveText("Adicionado");
  await page.getByRole("button", { name: "Minha Build 2 modelos" }).click();
  await expect(drawer(page)).toContainText("Vector M2");
  await expect(drawer(page)).toContainText("Sem oferta");
  await expect(drawer(page)).toContainText("Subtotal conhecido");
});
test("confirma o conflito da Bancada e permite cancelar a troca", async ({
  page,
}) => {
  await page.goto("/busca?q=placa+mãe");
  await action(page, "motherboard").click();
  await expect(action(page, "motherboard")).toHaveText("Adicionado");
  await page.goto("/busca?q=processador");
  await action(page, "cpu-b").click();
  await expect(drawer(page)).toContainText(/CPU usa AM5.*AM4/);
  await drawer(page).getByRole("button", { name: "Cancelar" }).click();
  await page.keyboard.press("Escape");
  await expect(action(page, "cpu-b")).toHaveText("+ Minha Build");
  await action(page, "cpu").click();
  await expect(action(page, "cpu")).toHaveText("Adicionado");
  await action(page, "cpu-c").click();
  await drawer(page).getByRole("button", { name: "Cancelar" }).click();
  await page.keyboard.press("Escape");
  await expect(action(page, "cpu")).toHaveText("Adicionado");
  await expect(action(page, "cpu-c")).toHaveText("+ Minha Build");
});

test("mantém o botão focado livre do aviso no zoom de 400%", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 180 });
  await page.goto("/busca?q=RTX4060");
  const button = action(page, "gpu-4060");
  await button.evaluate((e) =>
    e.scrollIntoView({ block: "end", behavior: "instant" }),
  );
  await button.click();
  const undo = page.getByRole("button", { name: "Desfazer" });
  await expect(undo).toBeVisible();
  await expect(button).toBeFocused();
  await expect
    .poll(() =>
      button.evaluate((e) => {
        const r = e.getBoundingClientRect();
        return e.contains(
          document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2),
        );
      }),
    )
    .toBe(true);
  await undo.click();
  await expect(button).toBeFocused();
});
test("adiciona acessório na página 2 e mantém PCs fora da montagem", async ({
  page,
}) => {
  await page.goto("/busca?pagina=2");
  const button = action(page, "arc-desk");
  await button.click();
  await expect(button).toHaveText("Adicionado");
  await expect(page).toHaveURL("/busca?pagina=2");
  await page.goto("/busca?q=pc");
  await expect(card(page, "atlas-g")).toBeVisible();
  await expect(card(page, "torre-a")).toBeVisible();
  await expect(
    page
      .locator("article")
      .getByRole("button", { name: /Minha Build|Adicionado/ }),
  ).toHaveCount(0);
});
test("reavalia a substituição se outra aba adicionar a placa durante a confirmação", async ({
  page,
  context,
}) => {
  await page.goto("/busca?q=processador");
  await action(page, "cpu").click();
  await expect(action(page, "cpu")).toHaveText("Adicionado");
  await action(page, "cpu-b").click();
  const confirm = drawer(page).getByRole("button", {
    name: "Confirmar alteração",
  });
  await expect(confirm).toBeEnabled();
  const other = await context.newPage();
  await other.goto("/busca?q=placa+mãe");
  await action(other, "motherboard").click();
  await expect(action(other, "motherboard")).toHaveText("Adicionado");
  await confirm.click();
  await expect(drawer(page)).toContainText("CPU AM5");
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(
    drawer(page).getByRole("article", { name: /Processador B/ }),
  ).toBeVisible();
  await expect(
    drawer(page).getByRole("article", { name: /Placa-mãe B/ }),
  ).toBeVisible();
});

test("Escape dispensa a troca e Adicionado abre o modelo original", async ({
  page,
}) => {
  await page.goto("/busca?q=processador");
  const cpu = action(page, "cpu");
  await cpu.click();
  await expect(cpu).toHaveText("Adicionado");
  await action(page, "cpu-c").click();
  await expect(
    drawer(page).getByRole("button", { name: "Confirmar alteração" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer(page)).toBeHidden();
  await cpu.click();
  await expect(
    drawer(page).getByRole("article", { name: /Processador A/ }),
  ).toBeFocused();
});
test("retira o aviso obsoleto após outra aba editar a montagem", async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await Promise.all([page.goto("/busca?q=ssd"), other.goto("/busca?q=mouse")]);
  await action(page, "storage").click();
  const undo = page.getByRole("button", { name: "Desfazer" });
  await undo.focus();
  await action(other, "vector-m2").click();
  await expect(
    page.getByRole("button", { name: "Minha Build 2 modelos" }),
  ).toBeVisible();
  await expect(undo).toHaveCount(0);
  await expect(action(page, "storage")).toBeFocused();
  await expect(page.getByRole("button", { name: "Ver montagem" })).toHaveCount(
    0,
  );
});

test("desfaz na comparação uma adição do cartão e mantém o foco na tabela", async ({
  page,
}) => {
  await page.goto("/busca?q=RTX4060");
  await action(page, "gpu-4060").click();
  await expect(action(page, "gpu-4060")).toHaveText("Adicionado");
  const choices = page.getByRole("checkbox", { name: /Comparar/ });
  await choices.first().check();
  await choices.last().check();
  await page.getByRole("button", { name: "Comparar", exact: true }).click();
  const table = page.getByRole("dialog", { name: "Comparar modelos" });
  await table.getByRole("button", { name: "Desfazer" }).click();
  await expect(
    table.getByRole("button", { name: /Minha Build/ }).first(),
  ).toBeFocused();
});

import { expect, test } from "@playwright/test";
test(
  "Home e Busca compartilham o campo e guardam apenas consultas enviadas",
  { tag: "@smoke" },
  async ({ page }) => {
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
      await page.evaluate(() =>
        localStorage.getItem("kurotech:recent-searches"),
      ),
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
      await page.evaluate(() =>
        localStorage.getItem("kurotech:recent-searches"),
      ),
    ).toBeNull();
  },
);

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
  const header = page.getByRole("button", {
    name: "Buscar peça...",
    exact: true,
  });
  await header.evaluate((button) =>
    button.addEventListener("click", () =>
      button.setAttribute("data-clicked", "true"),
    ),
  );
  await page.getByRole("link", { name: "Ir para o conteúdo" }).press("Enter");
  await expect(page).toHaveURL(/#conteudo$/);
  await page.keyboard.press("Tab");
  await expect(hero).toBeFocused();
  await hero.press("Space");
  const modal = page.getByRole("dialog", { name: "Buscar produtos ou jogos" });
  const field = modal.getByRole("combobox");
  await expect(field).toBeFocused();
  await expect(modal).toHaveCSS("height", "600px");
  await page.keyboard.press("Escape");
  await expect(hero).toBeFocused();
  await expect(header).not.toHaveAttribute("data-clicked", "true");
  await hero.press("Control+k");
  await expect(field).toBeFocused();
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

test("se o acionador da Home sair da página, Escape devolve o foco à busca do cabeçalho", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 540 });
  await page.goto("/");
  const hero = page.getByRole("button", {
    name: "Buscar produtos ou jogos...",
  });
  await hero.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page
    .locator("#busca-home-mobile")
    .evaluate((button) => button.remove());
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Buscar peça...", exact: true }),
  ).toBeFocused();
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

test("Escape retorna das categorias e das sugestões ao campo", async ({
  page,
}) => {
  await page.goto("/");
  const field = page.getByRole("combobox");
  await expect(field).toBeEditable();
  await field.click();
  await page
    .getByRole("link", { name: "Explorar todos os produtos" })
    .press("Escape");
  await expect(field).toBeFocused();
  await expect(page.getByText("Sugestões da equipe")).toBeHidden();
  await field.fill("mouse");
  await expect(page.getByRole("option").first()).toBeVisible();
  await page
    .getByRole("link", { name: "Ver todos os resultados" })
    .press("Escape");
  await expect(field).toBeFocused();
  await expect(page.getByRole("option")).toHaveCount(0);
});
test("explorar sai das ofertas na busca livre", async ({ page }) => {
  await page.goto("/busca?ofertas=1");
  await expect(page.getByRole("combobox")).toBeEditable();
  await page.getByRole("combobox").click();
  await page.getByRole("link", { name: "Explorar todos os produtos" }).click();
  await expect(page).toHaveURL(/\/busca$/);
});
test("Privacidade acompanha limpeza no diálogo da própria aba", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem("kurotech:recent-searches", '["teste"]'),
  );
  await page.goto("/privacidade");
  const clear = page.getByRole("button", { name: "Limpar buscas" });
  await expect(clear).toBeVisible();
  await page.getByRole("button", { name: "Buscar peça..." }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Limpar buscas" }).click();
  await dialog.getByRole("button", { name: "Confirmar limpeza" }).click();
  await expect(dialog.getByText("Buscas apagadas.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(clear).toHaveCount(0);
});

test("categoria substitui a entrada do diálogo e Voltar retorna à origem", async ({
  page,
}) => {
  await page.goto("/privacidade");
  await page.getByRole("button", { name: "Buscar peça..." }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("link", { name: "Mouse", exact: true }).click();
  await expect(page).toHaveURL(/busca\?q=Mouse$/);
  await expect(dialog).toBeHidden();
  await page.goBack();
  await expect(page).toHaveURL(/privacidade$/);
  await expect(dialog).toBeHidden();
});

for (const path of ["/", "/modo-guiado", "/bancada"]) {
  test(`sugestão em ${path} abre o detalhe com retorno à pesquisa`, async ({
    page,
  }) => {
    await page.goto(path);
    if (path !== "/")
      await page
        .getByRole("button", { name: "Buscar peça...", exact: true })
        .click();
    await page.getByRole("combobox").fill("RTX4060");
    await page.getByRole("option").first().click();
    await expect(page).toHaveURL(/\/produto\/gpu-4060\?retorno=/);
    await page.getByRole("link", { name: "Voltar à busca" }).click();
    await expect(page.getByRole("combobox")).toHaveValue("RTX4060");
    await expect(
      page.getByRole("link", {
        name: /ASUS • GPU GeForce RTX 4060/,
      }),
    ).toBeFocused();
  });
}

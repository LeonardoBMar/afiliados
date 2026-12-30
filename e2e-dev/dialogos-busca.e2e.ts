import { expect, test } from "@playwright/test";

test("cancelar filtros preserva a entrada substituída e o foco na busca", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto("/busca?q=RTX4060#produto-teste");
  await page.evaluate(() =>
    window.history.replaceState(
      { ...window.history.state, context: "busca" },
      "",
    ),
  );
  const trigger = page.getByRole("button", { name: "Abrir filtros" });
  await trigger.evaluate((button: HTMLButtonElement) => button.click());
  const dialog = page.getByRole("dialog", { name: "Filtros" });
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/busca\?q=RTX4060$/);
  expect(await page.evaluate(() => window.history.state.context)).toBe("busca");
  await page.evaluate(() =>
    window.history.replaceState({}, "", "/busca?q=RTX4060#resultados"),
  );
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await expect(page).toHaveURL(/busca\?q=RTX4060#resultados$/);
});

test("percorre a região rolável e os links da comparação sem sair do diálogo", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 226 });
  await page.goto("/busca?q=RTX4060");
  const choices = page.getByRole("checkbox", { name: /Comparar/ });
  await choices.first().check();
  await choices.last().check();
  const trigger = page.getByRole("button", { name: "Comparar", exact: true });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Comparar modelos" });
  const exit = dialog.getByRole("button", { name: "Fechar comparação" });
  async function visibleName(index: number) {
    const text = dialog.getByRole("link").nth(index);
    const visible = await text.evaluate((link) => {
      const range = document.createRange();
      range.selectNodeContents(link.lastChild ?? link);
      const name = range.getBoundingClientRect();
      const edge =
        link.closest("tr")?.querySelector("th")?.getBoundingClientRect()
          .right ?? 0;
      return (
        name.left >= edge &&
        name.right <= innerWidth &&
        name.top >= 0 &&
        name.bottom <= innerHeight
      );
    });
    expect(visible).toBe(true);
  }
  await expect(exit).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("region")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("link").first()).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("link").last()).toBeFocused();
  await visibleName(1);
  const actions = dialog.getByRole("button", { name: /Minha Build/ });
  for (const index of [0, 1]) {
    await page.keyboard.press("Tab");
    await expect(actions.nth(index)).toBeFocused();
    await expect(actions.nth(index)).toBeInViewport({ ratio: 1 });
  }
  const offers = dialog.getByRole("button", { name: /outra loja|Ver oferta/ });
  for (const index of [0, 1]) {
    await page.keyboard.press("Tab");
    await expect(offers.nth(index)).toBeFocused();
    await expect(offers.nth(index)).toBeInViewport({ ratio: 1 });
  }
  await page.keyboard.press("Tab");
  await expect(exit).toBeFocused();
  for (const index of [1, 0]) {
    await page.keyboard.press("Shift+Tab");
    await expect(offers.nth(index)).toBeFocused();
  }
  for (const index of [1, 0]) {
    await page.keyboard.press("Shift+Tab");
    await expect(actions.nth(index)).toBeFocused();
  }
  await page.keyboard.press("Shift+Tab");
  await expect(dialog.getByRole("link").last()).toBeFocused();
  await visibleName(1);
  await page.keyboard.press("Shift+Tab");
  await visibleName(0);
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await page.goForward();
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
});

test("ao passar para desktop, fechar os filtros devolve o foco aos resultados", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto("/busca?q=SSD");
  await page.getByRole("button", { name: "Abrir filtros" }).click();
  const dialog = page.getByRole("dialog", { name: "Filtros" });
  await expect(dialog).toBeVisible();
  await page.setViewportSize({ width: 1350, height: 800 });
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.locator("#resultados")).toBeFocused();
});
test("dois pedidos de fechar aguardam uma única volta antes de liberar o foco", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto("/busca?q=SSD");
  const trigger = page.getByRole("button", { name: "Abrir filtros" });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Filtros" });
  const pending = await dialog.evaluate((panel) => {
    const button = panel.querySelector("button");
    button?.click();
    button?.click();
    return panel.matches(":modal");
  });
  expect(pending).toBe(true);
  await expect(trigger).toBeFocused();
  await expect(page).toHaveURL(/busca\?q=SSD$/);
  await page.goForward();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});
test("mantém o ciclo dos filtros e a navegação nativa entre grupos", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto("/busca?q=RTX4060");
  const trigger = page.getByRole("button", { name: "Abrir filtros" });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Filtros" });
  const close = dialog.getByRole("button", { name: "Fechar filtros" });
  const apply = dialog.getByRole("button", { name: "Ver 2 produtos" });
  await expect(close).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(apply).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  const groups = dialog.locator("summary");
  await groups.first().press("Enter");
  await page.keyboard.press("Tab");
  await expect(groups.nth(1)).toBeFocused();
  await page.goBack();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await apply.click();
  await expect(dialog).not.toBeVisible();
  await expect(
    page.getByRole("heading", { name: "2 resultados encontrados" }),
  ).toBeFocused();
});

test("após Ir para o conteúdo devolve o foco aos acionadores dos diálogos", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto("/busca?q=ssd");
  await page.getByRole("link", { name: "Ir para o conteúdo" }).press("Enter");
  await expect(page).toHaveURL(/#conteudo$/);
  const filters = page.getByRole("button", { name: "Abrir filtros" });
  await filters.click();
  await expect(page.getByRole("dialog", { name: "Filtros" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(filters).toBeFocused();
  const choices = page.getByRole("checkbox", { name: /Comparar/ });
  await choices.first().check();
  await choices.last().check();
  const compare = page.getByRole("button", { name: "Comparar", exact: true });
  await compare.click();
  await expect(
    page.getByRole("dialog", { name: "Comparar modelos" }),
  ).toBeVisible();
  await page.goBack();
  await expect(compare).toBeFocused();
  await expect(page).toHaveURL(/#conteudo$/);
});

import { searchMetricsKey } from "../src/lib/search-storage-keys";
import { expect, test } from "@playwright/test";
test(
  "Ofertas abre a lista válida e permite retornar ao catálogo sem preço",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.goto("/");
    await page.getByRole("combobox").click();
    await page
      .getByRole("main")
      .getByRole("link", { name: "Ofertas", exact: true })
      .click();
    await expect(page).toHaveURL("/busca?ofertas=1");
    await expect(page.getByText("Preço pendente")).toHaveCount(0);
    await expect(page.getByRole("article").nth(4)).toBeVisible();
    await expect(
      page.getByRole("article").getByText("Destaque do Radar", { exact: true }),
    ).toHaveCount(4);
    await expect(page.getByText(/mínima|menor preço em|cupom/i)).toHaveCount(0);
    await page.getByRole("combobox").click();
    await page
      .getByRole("link", { name: "Explorar todos os produtos" })
      .click();
    await expect(page).toHaveURL("/busca");
    await page.getByRole("link", { name: "Próxima página" }).click();
    await expect(page.getByText("Preço pendente").first()).toBeVisible();
  },
);
test("reconfere outra loja sem sair e preserva a comparação", async ({
  page,
}) => {
  const errors = new Array<string>();
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.setViewportSize({ width: 320, height: 320 });
  await page.goto("/busca?q=RTX4060");
  const trigger = page.getByRole("button", { name: /outra loja/ }).first();
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: /Ofertas para/ });
  await expect(dialog.getByText(/Conferida/)).toHaveCount(2);
  await expect(page.locator("html")).toHaveCSS("overflow", "hidden");
  await expect(dialog).toHaveAccessibleName(/Ofertas para .*4060/);
  const title = dialog.getByRole("heading", { level: 2 });
  await expect(title).toHaveAttribute("id", /.+/);
  await expect(dialog).toHaveAttribute(
    "aria-labelledby",
    (await title.getAttribute("id")) ?? "",
  );
  await expect(dialog).toContainText(/R\$\s*1.899,00/);
  await expect(dialog).toContainText(/afiliado/i);
  await dialog
    .getByRole("button", { name: /Comprar/ })
    .last()
    .click();
  await expect(dialog).toContainText("Saída simulada");
  await expect(dialog.getByText(/Saída simulada/)).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await page.setViewportSize({ width: 1280, height: 800 });
  const choices = page.getByRole("checkbox", { name: /Comparar/ });
  await choices.first().check();
  await choices.last().check();
  await page.getByRole("button", { name: "Comparar", exact: true }).click();
  const table = page.getByRole("dialog", { name: "Comparar modelos" });
  const open = table.getByRole("button", { name: /outra loja/ });
  await open.click();
  await dialog
    .getByRole("button", { name: /Comprar/ })
    .first()
    .click();
  await expect(dialog).toContainText("Saída simulada");
  await page.goBack();
  await expect(open).toBeFocused();
  await page.goBack();
  await expect(table).toBeHidden();
  await expect(page).toHaveURL("/busca?q=RTX4060");
  const raw = await page.evaluate(
    (key) => sessionStorage.getItem(key),
    searchMetricsKey,
  );
  expect(JSON.parse(raw ?? "null")).toMatchObject({
    counts: { comparison: 1, exit: 2 },
  });
  expect(errors).toEqual([]);
  expect(raw).not.toMatch(/4060/i);
});

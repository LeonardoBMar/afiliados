import { expect, test, type Locator, type Page } from "@playwright/test";

async function tabTo(page: Page, target: Locator) {
  for (let step = 0; step < 20; step++) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((element) => element.matches(":focus-visible")))
      break;
  }
  await expect(target).toBeFocused();
  const indicator = page.locator(
    "label:has(input[type=radio]:focus-visible), :focus-visible:not(input[type=radio])",
  );
  await expect(indicator).toBeInViewport();
}

test("E14 muda o tema, recupera o foco do menu e chega à saída simulada pelo teclado", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/modo-guiado");
  const menu = page.getByRole("button", { name: "Abrir menu" });
  await tabTo(page, menu);
  await page.keyboard.press("Enter");
  const light = page.getByRole("button", { name: /Alabaster/ });
  await tabTo(page, light);
  await page.keyboard.press("Space");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await expect(menu).toHaveCSS("outline-style", "solid");

  await tabTo(page, page.getByRole("radio", { name: /CS2/ }));
  await page.keyboard.press("Space");
  await tabTo(page, page.getByRole("textbox"));
  await page.keyboard.type("4500");
  await tabTo(page, page.getByRole("radio", { name: "Fluidez" }));
  await page.keyboard.press("Space");
  await tabTo(page, page.getByRole("button", { name: "Encontrar meu PC" }));
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Configuração recomendada" }),
  ).toBeFocused();
  await tabTo(
    page,
    page.getByRole("button", { name: "Ver ofertas das peças" }),
  );
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Ofertas das peças" }),
  ).toBeFocused();
  const exit = page
    .getByRole("article", { name: /Processador A/ })
    .getByRole("button", { name: /Ir para Loja A/ });
  await tabTo(page, exit);
  const popup = page.waitForEvent("popup");
  await page.keyboard.press("Enter");
  const destination = await popup;
  await expect(destination).toHaveURL("/modo-guiado/saida");
  await destination.close();
  await expect(exit).toBeFocused();
});

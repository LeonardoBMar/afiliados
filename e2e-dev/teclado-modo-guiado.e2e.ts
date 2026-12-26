import { expect, test, type Locator, type Page } from "@playwright/test";

async function tabTo(page: Page, target: Locator) {
  for (let step = 0; step < 20; step++) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((element) => element.matches(":focus-visible")))
      break;
  }
  await expectVisibleFocus(target);
}

async function expectVisibleFocus(target: Locator) {
  await expect(target).toBeFocused();
  await expect
    .poll(() =>
      target.evaluate((control) => {
        if (!control.matches(":focus-visible")) return false;
        const labels =
          control instanceof HTMLInputElement ? control.labels : null;
        return [control, ...Array.from(labels ?? [])].some((element) => {
          const style = getComputedStyle(element);
          const box = element.getBoundingClientRect();
          if (
            box.width <= 1 ||
            box.height <= 1 ||
            parseFloat(style.outlineWidth) < 1 ||
            style.outlineColor === "rgba(0, 0, 0, 0)"
          )
            return false;
          return [box.top + 4, box.bottom - 4].every((y) =>
            element.contains(
              document.elementFromPoint(box.left + box.width / 2, y),
            ),
          );
        });
      }),
    )
    .toBe(true);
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
  await expectVisibleFocus(menu);

  await tabTo(page, page.getByRole("radio", { name: "Jogar" }));
  await page.keyboard.press("Space");
  await tabTo(page, page.getByRole("radio", { name: /CS2/ }));
  await page.keyboard.press("Space");
  await tabTo(page, page.getByRole("textbox"));
  await page.keyboard.type("4500");
  await tabTo(page, page.getByRole("radio", { name: "Mais FPS" }));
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
  await expectVisibleFocus(exit);
});

test("a troca de finalidade pelo teclado fica abaixo do cabeçalho ao editar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 305, height: 850 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4620.01");
  await page.getByRole("button", { name: "Encontrar meu PC" }).click();
  await page.getByRole("button", { name: "Editar respostas" }).press("Enter");
  await expect(page.getByRole("radio", { name: /CS2/ })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expectVisibleFocus(page.getByRole("radio", { name: "Jogar" }));
  await page.keyboard.press("ArrowRight");
  await expectVisibleFocus(
    page.getByRole("radio", { name: "Estudar e trabalhar" }),
  );
  await expect(page.getByRole("textbox")).toHaveValue("4.620,01");
});

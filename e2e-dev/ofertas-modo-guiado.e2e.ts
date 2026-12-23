import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const guided = "/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4500";

test(
  "E08 leva à comparação por teclado e identifica a comissão antes da escolha",
  { tag: "@smoke" },
  async ({ page }) => {
    const path = guided + "&guiadoCenario=comparacao-ofertas";
    await page.setViewportSize({ width: 320, height: 680 });
    await page.goto(path);
    await page.getByRole("button", { name: "Encontrar meu PC" }).click();
    const open = page.getByText("Ver ofertas das peças", { exact: true });
    await expect(open).toBeVisible();
    await open.press("Enter");
    const offers = page.getByRole("region", { name: "Ofertas das peças" });
    const heading = offers.getByRole("heading", {
      name: "Ofertas das peças",
      level: 2,
    });
    await expect(heading).toBeFocused();
    await expect(heading).toBeInViewport({ ratio: 1 });
    await expect(
      offers.getByText(/Podemos receber comissão por compras/),
    ).toBeVisible();
    await expect(offers).toContainText(/R\$\s*560,00/);
    await expect(offers).not.toContainText(/R\$\s*280,00/);
    await expect(offers.getByRole("link")).toHaveCount(0);
    const cpu = offers.getByRole("article", { name: /Processador A/ });
    await expect(cpu).toContainText(/Loja A/);
    await expect(cpu).toContainText(/1\.020,00/);
    await expect(cpu).toContainText(/Brasília/);
    await expect(cpu).toContainText(/11:00/);
    const expand = cpu.getByText("Ver mais 1 oferta", { exact: true });
    await expect(
      cpu.getByText("Link de afiliado", { exact: true }),
    ).toBeHidden();
    await expand.press("Space");
    await expect(
      cpu.getByText("Link de afiliado", { exact: true }),
    ).toBeVisible();
    const affiliate = cpu.getByRole("radio", { name: /Escolher Loja B/ });
    await expect(affiliate).toBeVisible();
    await expect(affiliate).toHaveAccessibleDescription(
      /Link de afiliado Podemos receber comissão/,
    );
    await expect(
      offers.getByRole("article", { name: /Gabinete F/ }).getByText(/Ver mais/),
    ).toHaveCount(0);
    const memory = offers.getByRole("article", { name: /Módulo DDR4/ });
    await memory.getByText("Ver mais 3 ofertas").press("Enter");
    await expect(
      memory.getByRole("radio", { name: /Loja D/ }),
    ).toHaveAccessibleDescription(
      /Vendido por Parceiro D.*Entregue por Loja D/,
    );
    await expect(memory.locator("label")).toHaveText([
      /Loja B/,
      /Loja C/,
      /Loja A/,
      /Loja D/,
    ]);
    await expect(memory.locator("time")).toHaveText([
      /11:30/,
      /11:30/,
      /11:00/,
      /11:00/,
    ]);
    const group = memory.getByRole("group", { name: /Módulo DDR4/ });
    await group.getByRole("radio", { name: /Loja B/ }).press("ArrowDown");
    const tied = group.getByRole("radio", { name: /Loja C/ });
    await expect(tied).toBeChecked();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(
      offers
        .getByRole("article", { name: /Placa-mãe/ })
        .getByRole("button", { name: /Ir para/ }),
    ).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(cpu.getByRole("button", { name: /Ir para/ })).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(cpu.getByRole("radio", { name: /Loja A/ })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(affiliate).toBeFocused();
    await expect(
      cpu.locator("label").filter({ hasText: "Loja B" }),
    ).toBeInViewport({ ratio: 1 });
    await expect(affiliate).toBeChecked();
    await expect(tied).toBeChecked();
    await expect(offers.getByRole("status")).toContainText("4.530,00");
    const report = await new AxeBuilder({ page })
      .include(`[id="${await offers.getAttribute("id")}"]`)
      .analyze();
    expect(report.violations).toEqual([]);
    await offers.getByRole("button", { name: "Voltar ao menor total" }).click();
    await expect(tied).toBeChecked();
    await expect(page).toHaveURL(guided);
  },
);

test.describe("Comparação por toque", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 720 } });

  test("E09 compara os totais, confirma o excesso e permite voltar ao menor preço", async ({
    page,
  }) => {
    await page.goto(guided);
    await page.getByRole("button", { name: "Encontrar meu PC" }).tap();
    await page.getByText("Ver ofertas das peças", { exact: true }).tap();
    const offers = page.getByRole("region", { name: "Ofertas das peças" });
    const cpu = offers.getByRole("article", { name: /Processador A/ });
    await cpu.getByText("Ver mais 1 oferta").tap();
    await cpu.getByRole("radio", { name: /Escolher Loja B/ }).tap();
    await cpu.getByRole("button", { name: /Revisar total/ }).tap();
    const snapshot = (await offers.getByRole("status").ariaSnapshot()).replace(
      /\s+/g,
      " ",
    );
    expect(snapshot).toMatch(/Menor total disponível.*4\.420,00/);
    expect(snapshot).toMatch(/Total com suas escolhas.*4\.530,00/);
    expect(snapshot).toMatch(/30,00 acima do seu teto/);
    const confirm = offers.getByRole("button", { name: "Confirmar escolha" });
    await confirm.tap();
    await expect(confirm).toBeHidden();
    await expect(offers).toContainText("4.530,00");
    await offers.getByRole("button", { name: "Voltar ao menor total" }).tap();
    await expect(offers).not.toContainText("4.530,00");
    await expect(offers).toContainText("4.420,00");
    await expect(page.getByRole("textbox")).toHaveValue("4.500,00");
    await expect(page).toHaveURL(guided);
  });
});

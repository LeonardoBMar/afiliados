import { expect, test } from "@playwright/test";

test("o catálogo demonstra o rodapé compacto do Modo Guiado e do Modo Bancada", async ({
  page,
}) => {
  await page.goto("/design-system");
  await page
    .getByRole("navigation", { name: "Catálogo" })
    .getByRole("link", { name: "Rodapés" })
    .click();
  await expect(page).toHaveURL(/#rodapes$/);
  await page.setViewportSize({ width: 320, height: 720 });

  const full = page.getByRole("region", { name: "Rodapé completo" });
  const compact = page.getByRole("region", { name: "Rodapé compacto" });
  const brand = compact.getByRole("link", { name: "KuroTech BR" });
  const privacy = compact.getByRole("link", { name: "Privacidade" });
  const transparency = compact.getByRole("link", {
    name: "Transparência comercial",
  });
  const light = page.getByRole("button", { name: "Alabaster, tema claro" });

  await expect(compact.getByText("Modo Guiado e Modo Bancada")).toBeVisible();
  await expect(full.getByText("Preços em R$ · PIX à vista")).toBeVisible();
  await expect(compact.getByText("Preços em R$ · PIX à vista")).toHaveCount(0);
  await expect(compact.getByText(/© \d{4} KuroTech BR/)).toBeVisible();
  await expect(brand).toHaveAttribute("href", "/");

  await light.click();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await brand.focus();
  await page.keyboard.press("Tab");
  await expect(privacy).toBeFocused();
  await expect(privacy).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Tab");
  await expect(transparency).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/transparencia");
  await expect(
    page.getByRole("heading", { level: 1, name: "Transparência" }),
  ).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/design-system#rodapes$/);
  await privacy.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/privacidade");
  await expect(
    page.getByRole("heading", { level: 1, name: "Privacidade" }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
});

test(
  "E2E-11 @privacy-clear Privacidade separa montagem, buscas e limpeza geral confirmada",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.goto("/design-system/minha-build");
    await page.getByRole("button", { name: "Adicionar SSD NVMe" }).click();
    await expect(
      page.getByRole("button", { name: "Adicionado: SSD NVMe" }),
    ).toBeVisible();
    await page.goto("/privacidade");
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await button("Alabaster, tema claro").click();
    await expect(button("Limpar buscas")).toHaveCount(0);
    const search = "kurotech:recent-searches";
    await page.evaluate((key) => {
      localStorage.setItem(key, '["SSD"]');
      localStorage.setItem("outro-app", "manter");
      sessionStorage.setItem("kurotech:guided:v1:teste", "teste");
      sessionStorage.setItem("outra-chave", "manter");
    }, search);
    await page.reload();
    await button("Limpar montagem").press("Enter");
    await expect(page.getByText(/Remover 1 modelo/)).toBeVisible();
    await button("Cancelar").press("Enter");
    await expect(button("Limpar montagem")).toBeFocused();
    await button("Limpar montagem").click();
    await button("Confirmar limpeza").click();
    await expect(button("Limpar montagem")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Minha Build", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate((key) => localStorage.getItem(key), search),
    ).toBe('["SSD"]');
    await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
    await page.goto("/design-system/minha-build");
    await button("Adicionar SSD NVMe").click();
    await expect(button("Adicionado: SSD NVMe")).toBeVisible();
    await page.goto("/privacidade");
    await button("Limpar buscas").click();
    await button("Confirmar limpeza").click();
    await expect(button("Limpar buscas")).toHaveCount(0);
    await expect(button("Minha Build 1 modelo")).toBeVisible();
    await button("Limpar dados locais").click();
    await expect(page.getByText(/Remover 1 modelo/)).toBeVisible();
    await button("Cancelar").click();
    await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
    await button("Limpar dados locais").click();
    await button("Confirmar limpeza").click();
    await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
    await expect(button("Minha Build")).toBeVisible();
    expect(
      await page.evaluate(() => [
        localStorage.getItem("kurotech:minha-build"),
        sessionStorage.getItem("kurotech:guided:v1:teste"),
        localStorage.getItem("outro-app"),
        sessionStorage.getItem("outra-chave"),
      ]),
    ).toEqual([null, null, "manter", "manter"]);
  },
);
test(
  "E2E-11 @privacy-cancel ao cancelar a limpeza em tela baixa, o botão em foco fica abaixo do cabeçalho",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 232 });
    await page.goto("/design-system/minha-build");
    await page.getByRole("button", { name: "Adicionar SSD NVMe" }).click();
    await expect(
      page.getByRole("button", { name: "Adicionado: SSD NVMe" }),
    ).toBeVisible();
    await page.goto("/privacidade");
    const trigger = page.getByRole("button", { name: "Limpar dados locais" });
    await trigger.press("Enter");
    await expect(page.getByText(/Remover 1 modelo/)).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("button", { name: "Confirmar limpeza" }),
    ).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    const header = page.getByRole("navigation", {
      name: "Navegação principal",
    });
    await expect
      .poll(async () => {
        const bottom = await header.evaluate(
          (node) => node.getBoundingClientRect().bottom,
        );
        return trigger.evaluate((node, edge) => {
          const { top, bottom } = node.getBoundingClientRect();
          return top > edge && bottom < window.innerHeight;
        }, bottom);
      })
      .toBe(true);
  },
);

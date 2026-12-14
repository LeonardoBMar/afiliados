import { expect, test } from "@playwright/test";

test("o rodapé da Home explica como a plataforma recebe comissões", async ({
  page,
}) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  const year = new Date().toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
  });

  await expect(
    footer.getByRole("link", { name: "KuroTech BR" }),
  ).toHaveAttribute("href", "/");
  await expect(
    footer.getByText(
      "O KuroTech BR pode receber comissão por compras realizadas através de links de afiliados. A comissão não influencia a ordem das ofertas nem nossas recomendações.",
    ),
  ).toBeVisible();
  await expect(footer.getByText(`© ${year} KuroTech BR`)).toBeVisible();
  await expect(
    footer.getByText("A compra é concluída no site da loja."),
  ).toBeVisible();
  await expect(footer.getByText("Preços em R$ · PIX à vista")).toBeVisible();
  await expect(footer.getByText("Preços conferidos manualmente")).toBeVisible();
  await expect(footer.getByText(/lojas sincronizadas/i)).toHaveCount(0);
});

test("os quatro grupos do rodapé se reorganizam sem rolagem lateral", async ({
  page,
}) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  const groups = [
    footer.getByRole("link", { name: "KuroTech BR" }),
    footer.getByRole("heading", { name: "Plataforma" }),
    footer.getByRole("heading", { name: "Transparência", exact: true }),
    footer.getByRole("heading", { name: "Institucional" }),
  ];

  for (const [width, columns] of [
    [320, 1],
    [768, 2],
    [1440, 4],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    const rowPositions = await Promise.all(
      groups.map(async (group) => {
        await expect(group).toBeVisible();
        return group.evaluate((element) => element.getBoundingClientRect().top);
      }),
    );

    expect(new Set(rowPositions).size, `${width} px`).toBe(4 / columns);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
});

test("os links do rodapé levam aos destinos publicados pelo teclado", async ({
  page,
}) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  const brand = footer.getByRole("link", { name: "KuroTech BR" });
  const home = footer.getByRole("link", { name: "Página inicial" });
  const disclosure = footer.getByRole("link", { name: "Links de afiliados" });
  const disclosureHeading = footer.getByRole("heading", {
    name: "Transparência comercial",
  });

  await expect(home).toHaveAttribute("href", "/");
  await brand.focus();
  await page.keyboard.press("Tab");
  await expect(home).toBeFocused();
  await expect(home).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Tab");
  await expect(disclosure).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL("/#transparencia-comercial");
  await expect(disclosureHeading).toBeFocused();
  await expect(disclosureHeading).toBeInViewport();
});

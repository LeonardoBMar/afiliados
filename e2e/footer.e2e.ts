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

test("a metodologia explica revisão, FPS e preços a partir do rodapé", async ({
  page,
}) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");

  await footer.getByRole("link", { name: "Página inicial" }).focus();
  await page.keyboard.press("Tab");
  await expect(
    footer.getByRole("link", { name: "Como escolhemos" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL("/como-funciona#como-escolhemos");
  await expect(
    page.getByRole("heading", { name: "Como escolhemos" }),
  ).toBeFocused();
  const main = page.getByRole("main");
  await expect(
    main.getByRole("heading", { level: 1, name: "Como funciona" }),
  ).toBeVisible();
  await expect(main.getByText(/uma configuração personalizada/i)).toBeVisible();
  await expect(main.getByText(/fonte da medição/i)).toBeVisible();

  await main.getByRole("link", { name: "Como comparamos preços" }).focus();
  await page.keyboard.press("Enter");
  const prices = main.getByRole("heading", { name: "Como comparamos preços" });
  await expect(page).toHaveURL("/como-funciona#precos");
  await expect(prices).toBeFocused();
  await expect(prices).toBeInViewport();
  await expect(main.getByText(/ao completar 24 horas/i)).toBeVisible();
  await expect(main.getByText(/orçamento insuficiente/i)).toBeVisible();
  await expect(main.getByText(/indisponibilidade/i)).toBeVisible();

  await main.getByRole("link", { name: "Voltar à Home" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("heading", { level: 1, name: /primeiro PC gamer/i }),
  ).toBeVisible();
});

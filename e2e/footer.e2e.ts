import { expect, test, type Page } from "@playwright/test";

async function returnHomeByKeyboard(page: Page) {
  await page
    .getByRole("main")
    .getByRole("link", { name: "Voltar à Home" })
    .focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/");
}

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

test("links de afiliados e lojas monitoradas explicam a transparência comercial", async ({
  page,
}) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  const affiliates = footer.getByRole("link", { name: "Links de afiliados" });
  const stores = footer.getByRole("link", { name: "Lojas monitoradas" });

  await footer.getByRole("link", { name: "Como comparamos preços" }).focus();
  await page.keyboard.press("Tab");
  await expect(affiliates).toBeFocused();
  await expect(affiliates).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL("/transparencia#afiliados");
  const main = page.getByRole("main");
  await expect(
    main.getByRole("heading", { name: "Links de afiliados" }),
  ).toBeFocused();
  await expect(
    main.getByText(/comissão fica fora da ordem das ofertas/i),
  ).toBeVisible();
  await expect(
    main.getByText(/compra é concluída no site da loja/i),
  ).toBeVisible();

  await page.waitForLoadState("load");
  await affiliates.focus();
  await expect(affiliates).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(stores).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/transparencia#lojas-monitoradas");
  await expect(
    main.getByRole("heading", { name: "Lojas monitoradas" }),
  ).toBeFocused();
  await expect(
    main.getByText(/ainda não há uma lista pública de lojas monitoradas/i),
  ).toBeVisible();

  await returnHomeByKeyboard(page);
});

test("os atalhos do rodapé preservam os filtros e funcionam a partir das páginas institucionais", async ({
  page,
}) => {
  const footer = page.getByRole("contentinfo");
  for (const [name, heading, fragment] of [
    ["Radar de Ofertas", "Radar de Ofertas", "radar-titulo"],
    ["Explorar por jogo", "Qual jogo você quer rodar?", "vitrine-titulo"],
  ] as const) {
    for (const origin of ["/?jogo=valorant", "/sobre"]) {
      await page.goto(origin);
      const link = footer.getByRole("link", { name });
      await expect(link).toBeVisible();
      await link.click();
      await expect(page).toHaveURL(
        (origin === "/sobre" ? "/" : origin) + "#" + fragment,
      );
      await expect(
        page.getByRole("heading", { level: 2, name: heading }),
      ).toBeFocused();
    }
  }
});

test("a metodologia explica revisão, FPS e preços a partir do rodapé", async ({
  page,
}) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");

  await footer.getByRole("link", { name: "Página inicial" }).focus();
  for (const name of [
    "Radar de Ofertas",
    "Explorar por jogo",
    "Como escolhemos",
  ]) {
    await page.keyboard.press("Tab");
    await expect(footer.getByRole("link", { name })).toBeFocused();
  }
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
  await expect(
    main.getByText(/identificador persistente da oferta em ordem crescente/i),
  ).toBeVisible();
  await expect(main.getByText(/ao completar 24 horas/i)).toBeVisible();
  await expect(main.getByText(/orçamento insuficiente/i)).toBeVisible();
  await expect(main.getByText(/indisponibilidade/i)).toBeVisible();

  await returnHomeByKeyboard(page);
  await expect(
    page.getByRole("heading", { level: 1, name: /primeiro PC gamer/i }),
  ).toBeVisible();
});

test("Sobre identifica o projeto e informa sobre canais no celular", async ({
  page,
}) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  const light = page.getByRole("button", { name: "Alabaster, tema claro" });
  await light.click();
  await page.setViewportSize({ width: 320, height: 720 });

  await footer.getByRole("link", { name: "Lojas monitoradas" }).focus();
  await page.keyboard.press("Tab");
  await expect(footer.getByRole("link", { name: "Sobre nós" })).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL("/sobre");
  await expect(
    page.getByRole("banner").getByRole("link", { name: "KuroTech BR" }),
  ).not.toHaveAttribute("aria-current", "page");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  const main = page.getByRole("main");
  await expect(
    main.getByRole("heading", { name: "Sobre o KuroTech BR", level: 1 }),
  ).toBeVisible();
  await expect(main.getByText(/primeiro PC gamer/i)).toBeVisible();
  const contact = main.getByRole("link", { name: "Contato" });
  await contact.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/sobre#contato");
  await expect(main.getByRole("heading", { name: "Contato" })).toBeFocused();
  await expect(
    main.getByText(/ainda não há um canal institucional de contato ativo/i),
  ).toBeVisible();
  await expect(footer.getByRole("link", { name: "Contato" })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );

  await returnHomeByKeyboard(page);
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
});

test("Privacidade descreve o cookie de tema e os controles disponíveis", async ({
  page,
}) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  await footer.getByRole("link", { name: "Sobre nós" }).focus();
  await page.keyboard.press("Tab");
  await expect(footer.getByRole("link", { name: "Privacidade" })).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL("/privacidade");
  const main = page.getByRole("main");
  await expect(
    main.getByRole("heading", { level: 1, name: "Privacidade" }),
  ).toBeVisible();
  await expect(main.getByText(/kurotech-theme/)).toBeVisible();
  await expect(main.getByText(/365 dias/)).toBeVisible();
  await expect(main.getByText(/armazenamento de montagens/)).toBeVisible();
  await expect(main.getByText(/Na demonstração/)).toHaveCount(0);
  await expect(main.getByRole("button", { name: /Limpar/ })).toHaveCount(0);
  await expect(
    main.getByText(
      /apague os dados deste site nas configurações do navegador/i,
    ),
  ).toBeVisible();
  await expect(main.getByText(/endereços IP/i)).toBeVisible();

  await main.getByRole("link", { name: "Direitos sobre seus dados" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/privacidade#direitos");
  await expect(
    main.getByRole("heading", { name: "Direitos sobre seus dados" }),
  ).toBeFocused();
  await expect(
    main.getByRole("link", { name: "Direitos dos titulares na ANPD" }),
  ).toHaveAttribute(
    "href",
    "https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados/direito-dos-titulares",
  );

  await returnHomeByKeyboard(page);
});

test("Termos de uso esclarecem onde a compra acontece", async ({ page }) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  await footer.getByRole("link", { name: "Privacidade" }).focus();
  await page.keyboard.press("Tab");
  await expect(
    footer.getByRole("link", { name: "Termos de uso" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL("/termos");
  const main = page.getByRole("main");
  await expect(
    main.getByRole("heading", { level: 1, name: "Termos de uso" }),
  ).toBeVisible();
  await main.getByRole("link", { name: "Compras nas lojas" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/termos#compras-nas-lojas");
  await expect(
    main.getByRole("heading", { name: "Compras nas lojas" }),
  ).toBeFocused();
  await expect(main.getByText(/a loja recebe o pagamento/i)).toBeVisible();
  await expect(
    main.getByText(/o preço e o estoque podem mudar/i),
  ).toBeVisible();
  await expect(
    main.getByRole("link", { name: "Aviso de privacidade" }),
  ).toHaveAttribute("href", "/privacidade");

  await returnHomeByKeyboard(page);
});

test("o sitemap inclui só os destinos institucionais indexáveis", async ({
  page,
  request,
}) => {
  const sitemapResponse = await request.get("/sitemap.xml");
  expect(sitemapResponse.ok()).toBe(true);
  const sitemap = await sitemapResponse.text();

  for (const [path, indexable] of [
    ["/sobre", true],
    ["/como-funciona", true],
    ["/transparencia", true],
    ["/privacidade", false],
    ["/termos", false],
  ] as const) {
    const response = await page.goto(path);
    expect(response?.ok()).toBe(true);
    await expect(page).toHaveTitle(/\S.+ \| KuroTech BR/);
    await expect(page.locator('head meta[name="description"]')).toHaveAttribute(
      "content",
      /\S/,
    );

    const canonical = page.locator('head link[rel="canonical"]');
    await expect(canonical).toHaveAttribute(
      "href",
      new RegExp(`^https?://[^/]+${path}$`),
    );
    const href = await canonical.getAttribute("href");
    const entry = `<loc>${href}</loc>`;
    const robots = page.locator('head meta[name="robots"]');

    if (indexable) {
      expect(sitemap).toContain(entry);
      await expect(robots).toHaveCount(0);
    } else {
      expect(sitemap).not.toContain(entry);
      await expect(robots).toHaveAttribute("content", /noindex,\s*follow/);
    }
  }
});

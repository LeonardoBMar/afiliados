import { expect, test } from "@playwright/test";

test(
  "restaura filtros por URL, com histórico, recarga, foco e rolagem",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.goto(
      "/?jogo=valorant&prioridade=fluidez&orcamento=04420.01&origem=menu",
    );
    await expect(page).toHaveURL(
      "/?origem=menu&jogo=valorant&orcamento=4420.01",
    );
    await expect(
      page.getByRole("button", { name: "Valorant", pressed: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Fluidez", pressed: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "Configurações para Valorant em 1080p",
      }),
    ).toBeVisible();
    await expect(
      page.getByText("Torre A (simulação)", { exact: true }),
    ).toBeVisible();

    const quality = page.getByRole("button", { name: "Qualidade de imagem" });
    await quality.scrollIntoViewIfNeeded();
    const top = await page.evaluate(() => scrollY);
    await quality.focus();
    await quality.press("Enter");
    await expect(quality).toBeFocused();
    await expect(quality).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(
      "/?origem=menu&jogo=valorant&prioridade=qualidade&orcamento=4420.01",
    );
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(top);

    const budget = page.getByRole("button", { name: "Até R$ 4 mil" });
    await budget.click();
    await expect(
      page.getByText("Orçamento insuficiente", { exact: true }),
    ).toBeVisible();
    await expect(page).toHaveURL(
      "/?origem=menu&jogo=valorant&prioridade=qualidade&orcamento=4000",
    );

    await page.goBack();
    await expect(quality).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.getByText("Torre A (simulação)", { exact: true }),
    ).toBeVisible();
    await page.goForward();
    await expect(budget).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(budget).toHaveAttribute("aria-pressed", "true");
    await expect(quality).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("button", { name: "Limpar filtros" }).click();
    await expect(page).toHaveURL("/?origem=menu");
    await expect(
      page.getByRole("button", { name: "CS2", pressed: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Fluidez", pressed: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Qualquer orçamento", pressed: true }),
    ).toBeVisible();
  },
);

for (const mobile of [false, true]) {
  test(`edita o orçamento por teclado em ${mobile ? "tela estreita" : "desktop"}`, async ({
    page,
  }) => {
    await page.setViewportSize(
      mobile ? { width: 375, height: 812 } : { width: 1440, height: 900 },
    );
    await page.goto("/?jogo=valorant&orcamento=4000");

    const trigger = page.getByRole("button", { name: "Personalizar" });
    const input = page.getByRole("textbox", {
      name: "Teto do orçamento em reais",
    });
    await trigger.focus();
    await trigger.press("Enter");
    await expect(input).toBeFocused();
    if (mobile)
      await expect(
        page.getByRole("dialog", { name: "Personalizar orçamento" }),
      ).toBeVisible();

    await input.fill("4419,999");
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await input.press("Enter");
    await expect(page).toHaveURL("/?jogo=valorant&orcamento=4000");
    await input.press("Escape");
    await expect(input).toBeHidden();
    await expect(trigger).toBeFocused();

    await trigger.press("Enter");
    await input.fill("4.419,99");
    await input.press("Enter");
    await expect(page).toHaveURL("/?jogo=valorant&orcamento=4419.99");
    await expect(trigger).toBeFocused();
    await expect(
      page.getByText(/Faltam R\$\s0,01 no seu orçamento/),
    ).toBeVisible();

    await trigger.click();
    await expect(input).toHaveValue("4419,99");
    await input.fill("4420");
    await page.getByRole("button", { name: "Cancelar" }).click();
    await expect(page).toHaveURL("/?jogo=valorant&orcamento=4419.99");

    await trigger.click();
    await input.fill("4420");
    await page.getByRole("button", { name: "Aplicar orçamento" }).click();
    await expect(trigger).toBeFocused();
    await expect(page).toHaveURL("/?jogo=valorant&orcamento=4420");
    await expect(
      page.getByText("Torre A (simulação)", { exact: true }),
    ).toBeVisible();
  });
}

test("ignora a resposta atrasada de outro perfil", async ({ page }) => {
  const available = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const finished = Promise.withResolvers<void>();
  await page.route("**/api/vitrine?jogo=valorant", async (route) => {
    const response = await route.fetch();
    available.resolve();
    await release.promise;
    try {
      await route.fulfill({ response });
    } finally {
      finished.resolve();
    }
  });

  await page.goto("/");
  await expect(
    page.getByText("Torre A (simulação)", { exact: true }),
  ).toBeVisible();
  const valorant = page.getByRole("button", { name: "Valorant" });
  await valorant.click();

  try {
    await available.promise;
    await expect(page.getByText("Atualizando configurações…")).toBeVisible();
    await page.getByRole("button", { name: "CS2" }).click();
    await page.getByRole("button", { name: "Até R$ 3 mil" }).click();
    await expect(
      page.getByText("Orçamento insuficiente", { exact: true }),
    ).toBeVisible();
  } finally {
    release.resolve();
  }

  await finished.promise;
  await expect(
    page.getByRole("heading", { name: "Configurações para CS2 em 1080p" }),
  ).toBeVisible();
  await expect(
    page.getByText("Orçamento insuficiente", { exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL("/?orcamento=3000");
});

test("mantém o foco dentro do diálogo de orçamento no celular", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.getByRole("button", { name: "Personalizar" }).click();

  const input = page.getByRole("textbox", {
    name: "Teto do orçamento em reais",
  });
  const cancel = page.getByRole("button", { name: "Cancelar" });
  await expect(input).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(cancel).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(input).toBeFocused();
});

test("mostra o orçamento em edição e descarta o rascunho ao trocar de teto", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 450 });
  await page.goto("/");
  const custom = page.getByRole("button", { name: "Personalizar" });
  await custom.focus();
  await custom.press("Enter");
  const input = page.getByRole("textbox", {
    name: "Teto do orçamento em reais",
  });
  await expect(input).toBeFocused();
  await expect(input).toBeInViewport({ ratio: 1 });
  await input.fill("3500");

  const quick = page.getByRole("button", { name: "Até R$ 4 mil" });
  await quick.click();
  await expect(input).toBeHidden();
  await expect(quick).toBeFocused();
  await expect(page).toHaveURL("/?orcamento=4000");
  await custom.click();
  await expect(input).toHaveValue("4000");
  await input.fill("5000");

  const clear = page.getByRole("button", { name: "Limpar filtros" });
  await clear.click();
  await expect(input).toBeHidden();
  await expect(clear).toBeFocused();
  await expect(page).toHaveURL("/");
});

test("as capas dos jogos têm o mesmo tamanho em 16:9 nas duas grades", async ({
  page,
}) => {
  await page.goto("/");
  const games = page.getByRole("group", { name: "Qual jogo você quer rodar?" });
  const covers = games.locator("img");
  await expect(covers).toHaveCount(2);
  for (const width of [320, 639, 640, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await games.scrollIntoViewIfNeeded();
    for (const cover of await covers.all()) {
      await expect(cover).toBeVisible();
      await expect(cover).toHaveCSS("object-fit", "cover");
      await expect
        .poll(() => cover.evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBeGreaterThan(0);
    }
    const [first, second] = await covers.evaluateAll((images) =>
      images.map((image) => {
        const { width, height } = image.getBoundingClientRect();
        return { width, height };
      }),
    );
    if (!first) throw new Error("Capa do jogo ausente");
    expect(second).toEqual(first);
    expect(first.width / first.height).toBeCloseTo(16 / 9, 2);
  }
});

test("a vitrine apresenta a hierarquia de títulos por configuração", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      level: 2,
      name: "Configurações para CS2 em 1080p",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 3, name: "Torre A (simulação)" }),
  ).toBeVisible();
});

test("se faltar a arte, o jogo mantém o espaço e continua selecionável", async ({
  page,
}) => {
  await page.route(/valorant[^/?&]*\.jpg/, (route) => route.abort());
  await page.goto("/");
  const game = page.getByRole("button", { name: "Valorant", exact: true });
  const other = page.getByRole("button", { name: "CS2", exact: true });
  await game.scrollIntoViewIfNeeded();
  await expect(game.locator("img")).toHaveCount(0);
  await expect(game.locator("svg")).toBeVisible();
  expect((await game.boundingBox())?.height).toBe(
    (await other.boundingBox())?.height,
  );
  await game.click();
  await expect(game).toHaveAttribute("aria-pressed", "true");
});

test("cola o teto com o prefixo R$ e confirma os centavos exatos na Home", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  const custom = page.getByRole("button", { name: "Personalizar" });
  await custom.click();
  const input = page.getByRole("textbox", {
    name: "Teto do orçamento em reais",
  });
  await expect(input).toBeFocused();
  await page.evaluate(() => navigator.clipboard.writeText("R$ 4.500,50"));
  await input.press("ControlOrMeta+V");
  await expect(input).toHaveValue("R$ 4.500,50");
  await input.press("Enter");

  await expect(page).toHaveURL(/\/\?orcamento=4500\.50?$/);
  await expect(custom).toBeFocused();
  await expect(
    page.getByText(/Teto personalizado de R\$\s4\.500,50/),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Revisar no Modo Guiado" }),
  ).toHaveAttribute(
    "href",
    "/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4500.5",
  );

  await custom.press("Enter");
  await expect(input).toHaveValue("4500,50");
});

test("a primeira troca de jogo aguarda a hidratação e preserva o teto de estudo", async ({
  page,
}) => {
  const ready = Promise.withResolvers<void>();
  await page.route("**/_next/**/*.js*", async (route) => {
    await ready.promise;
    await route.continue();
  });
  const game = page.getByRole("button", { name: "Valorant", exact: true });
  try {
    await page.goto("/?uso=estudo&perfil=cotidiano&orcamento=4420", {
      waitUntil: "commit",
    });
    await expect(game).toBeDisabled();
  } finally {
    ready.resolve();
  }
  await game.click();
  await expect(game).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL("/?jogo=valorant&orcamento=4420");
  await expect(
    page.getByRole("link", { name: "Revisar no Modo Guiado" }),
  ).toHaveAttribute(
    "href",
    "/modo-guiado?jogo=valorant&prioridade=fluidez&orcamento=4420",
  );
});

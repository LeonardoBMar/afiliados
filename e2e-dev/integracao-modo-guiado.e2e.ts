import { expect, test, type Page } from "@playwright/test";

function observeSubmissions(page: Page) {
  const submissions: string[] = [];
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      new URL(request.url()).pathname.startsWith("/api/modo-guiado/")
    )
      submissions.push(new URL(request.url()).pathname);
  });
  return submissions;
}

function budgetField(page: Page) {
  return page.getByRole("textbox", { name: "Teto do orçamento em reais" });
}

async function expectValorantAnswers(page: Page) {
  await expect(page.getByRole("radio", { name: "Valorant" })).toBeChecked();
  await expect(
    page.getByRole("radio", { name: "Melhor imagem" }),
  ).toBeChecked();
  await expect(budgetField(page)).toHaveValue("4.500,50");
}

async function expectCleanForm(page: Page) {
  await expect(
    page.getByRole("heading", { name: "Sua configuração começa aqui" }),
  ).toBeVisible();
  await expect(page.getByRole("radio", { checked: true })).toHaveAccessibleName(
    "Comparar",
  );
  await expect(budgetField(page)).toHaveValue("");
}

test(
  "E2E-01 @home-reopen / → /modo-guiado [available] · E01 monta pela Home, confirma e reabre uma consulta limpa",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    const submissions = observeSubmissions(page);
    const consultation = "/api/modo-guiado/consulta";
    const navigation = page.getByRole("navigation", {
      name: "Navegação principal",
    });
    const main = page.getByRole("main");
    const start = main.getByRole("link", {
      name: "Montar meu PC",
      exact: true,
    });
    const footer = page.getByRole("contentinfo");

    await page.goto("/");
    await expect(start).toHaveAttribute("href", "/modo-guiado");
    await expect(
      main.getByRole("link", { name: "Explorar por jogo" }),
    ).toHaveAttribute("href", "#vitrine-titulo");
    await expect(
      main.getByRole("link", { name: /Modo Guiado.*Começar agora/ }),
    ).toHaveAttribute("href", "/modo-guiado");
    const buildMenu = navigation.getByRole("button", { name: "Montar PC" });
    await buildMenu.click();
    await expect(
      navigation.getByRole("link", { name: "Modo Guiado" }),
    ).toHaveAttribute("href", "/modo-guiado");
    await expect(
      main.getByRole("link", { name: /Modo Bancada.*Abrir bancada/ }),
    ).toHaveAttribute("href", "/bancada");
    await expect(
      navigation.getByRole("link", { name: "Modo Bancada" }),
    ).toHaveAttribute("href", "/bancada");
    await page.keyboard.press("Escape");
    await expect(main.getByRole("searchbox")).toHaveCount(0);
    await expect(
      footer.getByRole("heading", { name: "Plataforma" }),
    ).toBeVisible();

    // O prefetch automático de next/link fica desativado em desenvolvimento.
    // Exercitar o pré-carregamento nativo pelo destino público do próprio link.
    const prefetch = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/modo-guiado" &&
        response.request().headers()["sec-purpose"]?.includes("prefetch") ===
          true,
      { timeout: 7000 },
    );
    await start.evaluate((link: HTMLAnchorElement) => {
      const hint = document.createElement("link");
      hint.rel = "prefetch";
      hint.href = link.href;
      document.head.append(hint);
    });
    const response = await prefetch;
    expect(response.ok()).toBe(true);
    await response.finished();
    expect(submissions).toEqual([]);

    await start.click();
    await expect(page).toHaveURL("/modo-guiado");
    await expectCleanForm(page);
    await expect(buildMenu).toHaveAttribute("aria-current", "location");
    await buildMenu.click();
    await expect(
      navigation.getByRole("link", { name: "Modo Guiado" }),
    ).toHaveAttribute("aria-current", "page");
    await page.keyboard.press("Escape");
    await expect(footer).toHaveCount(1);
    await expect(
      footer.getByRole("link", { name: "Privacidade" }),
    ).toBeVisible();
    await expect(
      footer.getByRole("link", { name: "Transparência comercial" }),
    ).toBeVisible();
    await expect(
      footer.getByRole("heading", { name: "Plataforma" }),
    ).toHaveCount(0);
    expect(submissions).toEqual([]);

    await page.getByRole("radio", { name: "Jogar" }).press("Space");
    await page.getByRole("radio", { name: /CS2/ }).press("Space");
    await budgetField(page).fill("4500");
    await page.getByRole("radio", { name: "Mais FPS" }).press("Space");
    expect(submissions).toEqual([]);
    await page.getByRole("button", { name: "Encontrar meu PC" }).click();
    await expect(
      page.getByRole("heading", { name: "Configuração recomendada" }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Configuração recomendada" }),
    ).toContainText("CS2 · Mais FPS · 1080p");
    await expect(
      page.getByRole("heading", { name: "Desempenho em jogo" }),
    ).toBeVisible();
    expect(submissions.filter((path) => path === consultation)).toEqual([
      consultation,
    ]);

    await navigation.getByRole("link", { name: "KuroTech BR" }).click();
    await start.click();
    await expect(page).toHaveURL("/modo-guiado");
    await expectCleanForm(page);
    expect(submissions.filter((path) => path === consultation)).toEqual([
      consultation,
    ]);

    await page.goBack();
    await expect(page).toHaveURL("/");
    await page.goBack();
    await expect(page).toHaveURL(
      "/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4500",
    );
    await expect(
      page.getByRole("heading", { name: "Configuração recomendada" }),
    ).toBeVisible();
  },
);

test(
  "E2E-01 @home-valorant / → /modo-guiado [available] · E02 revisa Valorant em qualidade com centavos e recomenda a torre da vitrine",
  { tag: "@smoke" },
  async ({ page }) => {
    const submissions = observeSubmissions(page);
    await page.goto("/");
    const documents: string[] = [];
    page.on("request", (request) => {
      if (request.isNavigationRequest()) documents.push(request.url());
    });
    const showcase = page.getByRole("region", {
      name: "Qual jogo você quer rodar?",
    });
    await showcase.getByRole("button", { name: "Valorant" }).click();
    await showcase.getByRole("button", { name: "Qualidade de imagem" }).click();
    await showcase.getByRole("button", { name: "Personalizar" }).click();
    await budgetField(page).fill("R$ 4.500,50");

    const review = showcase.getByRole("link", {
      name: "Revisar no Modo Guiado",
    });
    await expect(review).toHaveAttribute(
      "href",
      "/modo-guiado?jogo=valorant&prioridade=qualidade",
    );

    await showcase.getByRole("button", { name: "Aplicar orçamento" }).click();
    await expect(page).toHaveURL(
      "/?jogo=valorant&prioridade=qualidade&orcamento=4500.5",
    );
    await expect(showcase.getByRole("article")).toHaveCount(1);
    const tower = showcase.getByRole("article");
    await expect(tower).toContainText("Configuração disponível");
    const name = await tower.getByRole("heading", { level: 3 }).innerText();
    expect(documents).toEqual([]);

    await review.hover();
    await review.click();
    await expect(page).toHaveURL(
      "/modo-guiado?jogo=valorant&prioridade=qualidade&orcamento=4500.5",
    );
    await expectValorantAnswers(page);
    await expect(
      page.getByRole("heading", { name: "Sua configuração começa aqui" }),
    ).toBeVisible();
    expect(submissions).toEqual([]);

    await page.getByRole("button", { name: "Encontrar meu PC" }).click();
    const result = page.getByRole("region", {
      name: "Configuração recomendada",
    });
    await expect(result.getByText(name, { exact: true })).toBeVisible();
    await expect(result.getByText("Revisão 1", { exact: true })).toBeVisible();
    await expect(result).toContainText("Valorant · Melhor imagem · 1080p");
    await result.getByRole("button", { name: "Editar respostas" }).click();
    await expectValorantAnswers(page);
  },
);

for (const budget of [
  { label: "sem teto", home: "/", guided: "", display: "" },
  {
    label: "com teto",
    home: "/?orcamento=5000",
    guided: "&orcamento=5000",
    display: "5.000,00",
  },
]) {
  test(`E03 revisa CS2 e fluidez explícitos ${budget.label}`, async ({
    page,
  }) => {
    const submissions = observeSubmissions(page);
    await page.goto(budget.home);

    const showcase = page.getByRole("region", {
      name: "Qual jogo você quer rodar?",
    });
    await expect(
      showcase.getByRole("button", { name: "CS2", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      showcase.getByRole("button", { name: "Fluidez" }),
    ).toHaveAttribute("aria-pressed", "true");

    await showcase
      .getByRole("link", { name: "Revisar no Modo Guiado" })
      .click();
    await expect(page).toHaveURL(
      `/modo-guiado?jogo=cs2&prioridade=fluidez${budget.guided}`,
    );
    await expect(page.getByRole("radio", { name: /CS2/ })).toBeChecked();
    await expect(page.getByRole("radio", { name: "Mais FPS" })).toBeChecked();
    await expect(budgetField(page)).toHaveValue(budget.display);
    await expect(
      page.getByRole("heading", { name: "Sua configuração começa aqui" }),
    ).toBeVisible();
    expect(submissions).toEqual([]);
  });
}

for (const scenario of [
  {
    profile: "cotidiano",
    label: "Uso cotidiano",
    ceiling: "4420",
    price: /R\$\s*4\.420,00/,
    activity: "aulas, navegação e documentos",
    limit: "Não avaliamos reuniões",
  },
  {
    profile: "multitarefa",
    label: "Multitarefa",
    ceiling: "4620",
    price: /R\$\s*4\.620,00/,
    activity: "reuniões com planilhas",
    limit: "Não avaliamos edição de vídeo",
  },
]) {
  test(
    `E2E-02 @home-${scenario.profile} / → /modo-guiado [available] · ${scenario.label} no teto exato`,
    { tag: "@smoke" },
    async ({ page, context }) => {
      const submissions = observeSubmissions(page);
      await page.goto("/");
      await page
        .getByRole("main")
        .getByRole("link", { name: "Montar meu PC", exact: true })
        .click();
      await expectCleanForm(page);
      await page.getByRole("radio", { name: "Jogar" }).press("Space");
      await page.getByRole("radio", { name: /CS2/ }).press("Space");
      await page.getByRole("radio", { name: "Mais FPS" }).press("Space");
      await budgetField(page).fill(scenario.ceiling);
      await page
        .getByRole("radio", { name: "Estudar e trabalhar" })
        .press("Space");
      await page.getByRole("radio", { name: scenario.label }).press("Space");
      const gameTerms = /CS2|Valorant|1080p|FPS|Melhor imagem|\bjogos?\b/i;
      await expect(page.getByRole("main")).not.toContainText(gameTerms);
      expect(submissions).toEqual([]);
      await page.getByRole("button", { name: "Encontrar meu PC" }).click();
      const result = page.getByRole("region", {
        name: "Configuração recomendada",
      });
      await expect(result).toBeVisible();
      await expect(page).toHaveURL(
        `/modo-guiado?uso=estudo&perfil=${scenario.profile}&orcamento=${scenario.ceiling}`,
      );
      await expect(result).not.toContainText(gameTerms);
      for (const text of [
        scenario.label,
        "Total das peças no PIX",
        scenario.price,
        "Total igual ao seu teto",
        "16 GB de RAM",
        "SSD de 1 TB",
        scenario.activity,
        scenario.limit,
      ])
        await expect(result).toContainText(text);
      expect(
        submissions.filter((path) => path === "/api/modo-guiado/consulta"),
      ).toHaveLength(1);
      const linked = await context.newPage();
      const copied = observeSubmissions(linked);
      await linked.goto(page.url());
      await expect(
        linked.getByRole("radio", { name: scenario.label }),
      ).toBeChecked();
      await expect(
        linked.getByRole("button", { name: "Encontrar meu PC" }),
      ).toBeEnabled();
      await expect(
        linked.getByRole("heading", { name: "Sua configuração começa aqui" }),
      ).toBeVisible();
      expect(copied).toEqual([]);
      await linked.close();
    },
  );
}

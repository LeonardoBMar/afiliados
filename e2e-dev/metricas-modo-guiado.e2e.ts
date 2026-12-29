import { expect, test, type Page, type Locator } from "@playwright/test";
async function expectCount(region: Locator, label: string, value: string) {
  const entry = region
    .locator("div")
    .filter({ has: region.page().getByText(label, { exact: true }) });
  await expect(entry.getByRole("definition")).toHaveText(value);
}
const url = "/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4500";
async function submit(page: Page, scenario = "available") {
  await page.goto(url + "&guiadoCenario=" + scenario);
  await page.getByRole("button", { name: "Encontrar meu PC" }).click();
}
test("uma apresentação envia só a referência temporária e o perfil, sem orçamento ou seleção", async ({
  page,
}) => {
  const events: unknown[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/api/modo-guiado/metricas"))
      events.push(request.postDataJSON());
  });
  await submit(page);
  await expect(
    page.getByRole("heading", { name: "Configuração recomendada" }),
  ).toBeVisible();
  await expect.poll(() => events.length).toBe(2);
  expect(events).toEqual([
    {
      scope: expect.any(String),
      event: {
        type: "started",
        preference: "compare",
        confirmedAt: expect.any(String),
        attemptId: expect.any(String),
        game: "cs2",
        priority: "fluidez",
      },
    },
    {
      scope: expect.any(String),
      event: {
        type: "presented",
        displayed: "parts",
        outcomes: { parts: "recommended", desktop: "over-budget" },
        attemptId: expect.any(String),
        result: "recommended",
        measured: true,
        band: "up-to-5k",
      },
    },
  ]);
});

async function openMetrics(page: Page) {
  await page.getByText("Métricas da demonstração", { exact: true }).click();
  return page.getByRole("region", { name: "Resumo da sessão" });
}
test("E15 restaura a loja, deduplica saídas e isola outra aba", async ({
  page,
  context,
}) => {
  await submit(page);
  await page.getByRole("button", { name: "Ver ofertas das peças" }).click();
  const cpu = page.getByRole("article", { name: /Processador A/ });
  await cpu.getByRole("button", { name: /Ver mais/ }).click();
  const choice = cpu.getByRole("radio", { name: /Loja B/ });
  await choice.check();
  await page.getByRole("button", { name: "Confirmar escolha" }).click();
  await page.reload();
  await expect(choice).toBeChecked();
  for (const action of [
    cpu.getByRole("button", { name: /Ir para Loja B/ }),
    page
      .getByRole("article", { name: /SSD NVMe/ })
      .getByRole("button", { name: /Ir para Loja A/ }),
  ]) {
    const [tab] = await Promise.all([
      page.waitForEvent("popup"),
      action.click(),
    ]);
    await tab.waitForURL("**/modo-guiado/saida");
    await tab.close();
  }
  const metrics = await openMetrics(page);
  await expectCount(metrics, "Tentativas", "1");
  await expectCount(metrics, "Saídas únicas", "1");
  await expectCount(metrics, "Taxa de saída", "100%");
  await expectCount(metrics, "Cobertura de FPS", "100%");
  const other = await context.newPage();
  await other.goto(page.url());
  const empty = await openMetrics(other);
  await expectCount(empty, "Tentativas", "0");
  await expectCount(empty, "Taxa de saída", "Sem dados");
  await other.close();
});

test(
  "E2E-10 @metrics-expired /modo-guiado [offer-expires-on-exit] · E15 preserva a recomendação inicial quando o novo total excede o teto em R$ 30",
  { tag: "@smoke" },
  async ({ page }) => {
    await submit(page, "offer-expires-on-exit");
    await page.getByRole("button", { name: "Ver ofertas das peças" }).click();
    await page
      .getByRole("article", { name: /SSD NVMe/ })
      .getByRole("button", { name: /Ir para Loja A/ })
      .click();
    await expect(page.getByText(/Falta R\$\s*30,00/)).toBeVisible();
    const metrics = await openMetrics(page);
    await expectCount(metrics, "Recomendações", "1");
    await expectCount(metrics, "Orçamento insuficiente", "0");
    await expectCount(metrics, "Acima do teto", "1");
    await expectCount(metrics, "Cobertura de FPS", "100%");
    await expectCount(metrics, "Oferta vencida", "1");
    await expectCount(metrics, "Saídas únicas", "0");
    await page
      .getByRole("combobox", { name: "Perfil" })
      .selectOption("valorant:fluidez");
    await expectCount(metrics, "Tentativas", "0");
    await page
      .getByRole("combobox", { name: "Perfil" })
      .selectOption("cs2:fluidez");
    await page.getByRole("combobox", { name: "Período" }).selectOption("week");
    await expectCount(metrics, "Tentativas", "1");
  },
);
test("a substituição antes da resposta conta uma interrupção sem derrubar a cobertura", async ({
  page,
}) => {
  await submit(page, "demora");
  await page.getByRole("radio", { name: "Valorant" }).press("Space");
  await page.getByRole("button", { name: "Atualizar recomendação" }).click();
  await expect(
    page.getByText("Valorant · Mais FPS · 1080p", { exact: true }),
  ).toBeVisible({ timeout: 10000 });
  const metrics = await openMetrics(page);
  await expectCount(metrics, "Tentativas", "2");
  await expectCount(metrics, "Consultas interrompidas", "1");
  await expectCount(metrics, "Cobertura comercial", "100%");
});

test(
  "E2E-10 @metrics-failure /modo-guiado [available] · falha de rede sem saída",
  { tag: "@smoke" },
  async ({ page }) => {
    await submit(page);
    await page.getByRole("button", { name: "Ver ofertas das peças" }).click();
    await page.route("**/api/modo-guiado/reconferencia", (r) => r.abort());
    await page
      .getByRole("article", { name: /SSD NVMe/ })
      .getByRole("button", { name: /Ir para Loja A/ })
      .click();
    await expect(
      page.getByRole("heading", { name: "Saída interrompida" }),
    ).toBeVisible();
    const metrics = await openMetrics(page);
    await expectCount(metrics, "Falha de reconferência", "1");
    await expectCount(metrics, "Saídas únicas", "0");
    await expectCount(metrics, "Falhas definitivas", "0");
  },
);
test("resumo indisponível pode ser atualizado sem repetir a consulta", async ({
  page,
}) => {
  await submit(page);
  await page
    .getByRole("heading", { name: "Configuração recomendada" })
    .waitFor();
  await page.route("**/api/modo-guiado/metricas", async (route) => {
    if (route.request().postData()?.includes('"period"'))
      return route.fulfill({ json: { invalid: true } });
    return route.continue();
  });
  const metrics = await openMetrics(page);
  await expect(page.getByText(/Resumo indisponível/)).toBeVisible();
  await page.unroute("**/api/modo-guiado/metricas");
  await page.getByRole("button", { name: "Atualizar métricas" }).click();
  await expectCount(metrics, "Tentativas", "1");
});

test("recupera uma falha técnica na mesma tentativa com o painel aberto", async ({
  page,
}) => {
  await submit(page, "recuperacao-manual");
  const retry = page.getByRole("button", { name: "Tentar novamente" });
  await expect(retry).toBeVisible();
  const metrics = await openMetrics(page);
  await expectCount(metrics, "Erros recuperáveis", "1");
  await retry.click();
  await expectCount(metrics, "Recomendações", "1");
  await expectCount(metrics, "Erros recuperáveis", "0");
  await expectCount(metrics, "Tentativas", "1");
});
test("limpar durante a espera mantém uma tentativa interrompida", async ({
  page,
}) => {
  await submit(page, "demora");
  await page.getByRole("button", { name: "Limpar respostas" }).click();
  const metrics = await openMetrics(page);
  await expectCount(metrics, "Consultas interrompidas", "1");
  await expectCount(metrics, "Cobertura comercial", "Sem dados");
});

test("a tentativa iniciada sem conexão é registrada uma vez ao recuperar", async ({
  page,
  context,
}) => {
  await page.goto(url);
  const button = page.getByRole("button", { name: "Encontrar meu PC" });
  await expect(button).toBeEnabled();
  await context.setOffline(true);
  try {
    await button.click();
    await expect(
      page.getByRole("button", { name: "Tentar novamente" }),
    ).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(
    page.getByRole("heading", { name: "Configuração recomendada" }),
  ).toBeVisible();
  const metrics = await openMetrics(page);
  await expectCount(metrics, "Tentativas", "1");
  await expectCount(metrics, "Recomendações", "1");
});

for (const delivered of [false, true]) {
  test(
    "recupera o diagnóstico uma vez após falha " +
      (delivered ? "na confirmação de entrega" : "antes da entrega"),
    async ({ page }) => {
      await submit(page);
      await page.getByRole("button", { name: "Ver ofertas das peças" }).click();
      await page.route("**/api/modo-guiado/reconferencia", (r) => r.abort());
      await page.route("**/api/modo-guiado/metricas", async (route) => {
        if (route.request().postData()?.includes('"blocked"')) {
          if (delivered) await route.fetch();
          return route.abort();
        }
        return route.continue();
      });
      await page
        .getByRole("article", { name: /SSD NVMe/ })
        .getByRole("button", { name: /Ir para Loja A/ })
        .click();
      await expect(
        page.getByRole("heading", { name: "Saída interrompida" }),
      ).toBeVisible();
      const metrics = await openMetrics(page);
      await expect(page.getByText(/Resumo indisponível/)).toBeVisible();
      await page.unroute("**/api/modo-guiado/metricas");
      await page.unroute("**/api/modo-guiado/reconferencia");
      await page.reload();
      await expect(
        page.getByRole("heading", { name: "Configuração recomendada" }),
      ).toBeVisible();
      await openMetrics(page);
      await expectCount(metrics, "Falha de reconferência", "1");
      await expectCount(metrics, "Saídas únicas", "0");
    },
  );
}

test("o filtro das métricas acompanha a finalidade sem iniciar uma tentativa", async ({
  page,
}) => {
  await page.goto("/modo-guiado");
  const metrics = await openMetrics(page);
  const filter = page.getByRole("combobox", { name: "Perfil" });
  await expect(filter).toBeDisabled();
  await expect(filter.locator("option")).toHaveCount(1);
  await page.getByRole("radio", { name: "Jogar" }).press("Space");
  await filter.selectOption("cs2:fluidez");
  await page.getByRole("radio", { name: "Estudar e trabalhar" }).press("Space");
  await expect(filter).toHaveValue("all");
  await expect(filter.locator("option")).toHaveText([
    "Todos os perfis",
    "Uso cotidiano",
    "Multitarefa",
  ]);
  await expectCount(metrics, "Tentativas", "0");
});

for (const [key, scenario, reason] of [
  ["promotion", "promotion-ends-on-exit", "Oferta vencida"],
  ["stock", "stock-lost-on-exit", "Sem estoque"],
  ["price", "price-decreases-on-exit", "Preço alterado"],
] as const) {
  test(
    `E2E-10 @metrics-${key} /modo-guiado [${scenario}] · bloqueio preserva o resultado inicial`,
    { tag: "@smoke" },
    async ({ page, context }) => {
      await submit(page, scenario);
      await page.getByRole("button", { name: "Ver ofertas das peças" }).click();
      const exit = page
        .getByRole("article", { name: /SSD NVMe/ })
        .getByRole("button", { name: /Ir para Loja A/ });
      await exit.click();
      await expect(exit).not.toBeEnabled();
      const metrics = await openMetrics(page);
      await expectCount(metrics, reason, "1");
      await expectCount(metrics, "Recomendações", "1");
      await expectCount(metrics, "Saídas únicas", "0");
      expect(context.pages()).toHaveLength(1);
    },
  );
}

test("saídas do PC e das peças preservam uma tentativa e uma intenção geral", async ({
  page,
  context,
}) => {
  await page.goto(url.replace("4500", "4750"));
  await page.getByRole("button", { name: "Encontrar meu PC" }).click();
  const buy = page.getByRole("button", { name: "Comprar PC montado" });
  const release = Promise.withResolvers<void>();
  await page.route(
    "**/api/modo-guiado/reconferencia",
    async (route) => {
      await release.promise;
      await route.abort();
    },
    { times: 1 },
  );
  await expect(buy).toBeEnabled();
  await buy.press("Enter");
  try {
    const pending = page.getByRole("button", { name: /Conferindo o conjunto/ });
    await expect(pending).toBeDisabled();
    await expect(pending).toBeFocused();
    await page.keyboard.press("Enter");
  } finally {
    release.resolve();
  }
  const notice = page.getByText(/Não foi possível conferir a oferta/);
  await expect(notice).toBeVisible();
  await expect(notice).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(buy).toBeFocused();
  expect(context.pages()).toHaveLength(1);
  const popup = page.waitForEvent("popup");
  await buy.dblclick();
  const tab = await popup;
  await tab.waitForURL("**/modo-guiado/saida");
  expect(context.pages()).toHaveLength(2);
  await tab.close();
  await expect(buy).toBeDisabled();
  await page.getByRole("button", { name: "Alabaster, tema claro" }).click();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await expect(
    page
      .getByRole("region", { name: "PC montado recomendado" })
      .getByRole("heading", { name: "Atlas G" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Ver peças separadas" }).click();
  await page.getByRole("button", { name: "Ver ofertas das peças" }).click();
  const second = page.waitForEvent("popup");
  await page
    .getByRole("article", { name: /SSD NVMe/ })
    .getByRole("button", { name: /Ir para Loja A/ })
    .click();
  const shop = await second;
  await shop.waitForURL("**/modo-guiado/saida");
  await shop.close();
  const metrics = await openMetrics(page);
  for (const label of [
    "Tentativas",
    "Comparações apresentadas",
    "Montado · saídas",
    "Peças · saídas",
    "Saídas únicas",
  ])
    await expectCount(metrics, label, "1");
});

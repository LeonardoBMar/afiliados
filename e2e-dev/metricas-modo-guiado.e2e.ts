import { expect, test, type Page } from "@playwright/test";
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
        attemptId: expect.any(String),
        game: "cs2",
        priority: "fluidez",
      },
    },
    {
      scope: expect.any(String),
      event: {
        type: "presented",
        attemptId: expect.any(String),
        result: "recommended",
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
  await expect(metrics).toContainText("Tentativas1");
  await expect(metrics).toContainText("Saídas únicas1");
  await expect(metrics).toContainText("Taxa de saída100%");
  const other = await context.newPage();
  await other.goto(page.url());
  const empty = await openMetrics(other);
  await expect(empty).toContainText("Tentativas0");
  await expect(empty).toContainText("Taxa de saídaSem dados");
  await other.close();
});

test("E15 preserva a recomendação inicial quando o novo total excede o teto em R$ 30", async ({
  page,
}) => {
  await submit(page, "offer-expires-on-exit");
  await page.getByRole("button", { name: "Ver ofertas das peças" }).click();
  await page
    .getByRole("article", { name: /SSD NVMe/ })
    .getByRole("button", { name: /Ir para Loja A/ })
    .click();
  await expect(page.getByText(/Falta R\$\s*30,00/)).toBeVisible();
  const metrics = await openMetrics(page);
  await expect(metrics).toContainText("Recomendações1");
  await expect(metrics).toContainText("Orçamento insuficiente0");
  await expect(metrics).toContainText("Acima do teto1");
  await expect(metrics).toContainText("Saídas únicas0");
  await page
    .getByRole("combobox", { name: "Perfil" })
    .selectOption("valorant-fluidez");
  await expect(metrics).toContainText("Tentativas0");
  await page
    .getByRole("combobox", { name: "Perfil" })
    .selectOption("cs2-fluidez");
  await page.getByRole("combobox", { name: "Período" }).selectOption("week");
  await expect(metrics).toContainText("Tentativas1");
});
test("a substituição antes da resposta conta uma interrupção sem derrubar a cobertura", async ({
  page,
}) => {
  await submit(page, "demora");
  await page.getByRole("radio", { name: "Valorant" }).press("Space");
  await page.getByRole("button", { name: "Atualizar recomendação" }).click();
  await expect(
    page.getByText("Valorant · Fluidez · 1080p", { exact: true }),
  ).toBeVisible({ timeout: 10000 });
  const metrics = await openMetrics(page);
  await expect(metrics).toContainText("Tentativas2");
  await expect(metrics).toContainText("Consultas interrompidas1");
  await expect(metrics).toContainText("Cobertura comercial100%");
});

test("uma falha de reconferência aparece no diagnóstico, sem contar uma saída", async ({
  page,
}) => {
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
  await expect(metrics).toContainText("Falha de reconferência1");
  await expect(metrics).toContainText("Saídas únicas0");
  await expect(metrics).toContainText("Falhas definitivas0");
});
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
  await expect(metrics).toContainText("Tentativas1");
});

test("recupera uma falha técnica na mesma tentativa com o painel aberto", async ({
  page,
}) => {
  await submit(page, "recuperacao-manual");
  const retry = page.getByRole("button", { name: "Tentar novamente" });
  await expect(retry).toBeVisible();
  const metrics = await openMetrics(page);
  await expect(metrics).toContainText("Erros recuperáveis1");
  await retry.click();
  await expect(metrics).toContainText("Recomendações1");
  await expect(metrics).toContainText("Erros recuperáveis0");
  await expect(metrics).toContainText("Tentativas1");
});
test("limpar durante a espera mantém uma tentativa interrompida", async ({
  page,
}) => {
  await submit(page, "demora");
  await page.getByRole("button", { name: "Limpar respostas" }).click();
  const metrics = await openMetrics(page);
  await expect(metrics).toContainText("Consultas interrompidas1");
  await expect(metrics).toContainText("Cobertura comercialSem dados");
});

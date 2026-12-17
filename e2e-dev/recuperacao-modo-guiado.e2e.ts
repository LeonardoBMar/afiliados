import { expect, test } from "@playwright/test";

const guided = "/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=";

test("E06 um centavo abaixo do mínimo, permite alterar o teto sem confirmar pelo visitante", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto(guided + "4419.99");
  const budget = page.getByRole("textbox", {
    name: "Teto do orçamento em reais",
  });
  await budget.press("Enter");
  const panel = page.getByRole("region", { name: "Orçamento insuficiente" });
  await expect(
    panel.getByRole("heading", { name: "Orçamento insuficiente" }),
  ).toBeFocused();
  await expect(
    panel.getByRole("heading", { name: "Orçamento insuficiente" }),
  ).toHaveAccessibleDescription(/Falta R\$\s*0,01/);
  await expect(panel).toContainText(/R\$\s*4\.419,99/);
  await expect(panel).toContainText(
    /frete, montagem, sistema operacional ou periféricos/,
  );
  await expect(panel.getByRole("link")).toHaveCount(0);
  await panel.getByRole("button", { name: "Alterar orçamento" }).click();
  await expect(budget).toBeFocused();
  await expect(budget).toHaveValue("4.419,99");
  await panel
    .getByRole("button", { name: /Usar R\$\s*4\.420,00 como teto/ })
    .click();
  await expect(budget).toBeFocused();
  await expect(budget).toHaveValue("4.420,00");
  await expect(page.getByRole("slider")).toHaveAttribute(
    "aria-valuetext",
    /^R\$\s*4\.420,00$/,
  );
  const recommendation = page.getByRole("heading", {
    name: "Configuração recomendada",
  });
  await expect(recommendation).toHaveCount(0);
  await budget.press("Enter");
  await expect(recommendation).toBeFocused();
  await expect(page.getByText("Total igual ao seu teto")).toBeVisible();
});

test("sem estoque da torre A, calcula a diferença pela menor torre completa", async ({
  page,
}) => {
  await page.goto(guided + "4500&guiadoCenario=torre-a-sem-estoque");
  await page.getByRole("textbox").press("Enter");
  const result = page.getByRole("region", { name: "Orçamento insuficiente" });
  await expect(
    result.getByRole("heading", { name: "Orçamento insuficiente" }),
  ).toHaveAccessibleDescription(/Falta R\$\s*120,00/);
  await expect(
    result.getByRole("button", { name: /Usar R\$\s*4\.620,00 como teto/ }),
  ).toBeVisible();
  await expect(result).not.toContainText(/4\.420,00/);
});

for (const [scenario, explanation] of [
  ["empty", /preparando as configurações/i],
  ["withdrawn", /não há configuração publicada/i],
  ["expired", /peça sem oferta válida/i],
  ["out-of-stock", /peça sem oferta válida/i],
] as const) {
  test(`E07 indisponibilidade sem apresentar preço parcial ou sugerir novo teto (${scenario})`, async ({
    page,
  }) => {
    await page.goto(guided + "5000&guiadoCenario=" + scenario);
    await page.getByRole("textbox").press("Enter");
    const panel = page.getByRole("region", {
      name: "Configuração indisponível",
    });
    await expect(
      panel.getByRole("heading", { name: "Configuração indisponível" }),
    ).toBeFocused();
    await expect(panel).toContainText(explanation);
    await expect(panel).not.toContainText(
      /R\$|aumentar|alterar orçamento|tentar novamente/i,
    );
    await expect(
      panel.getByRole("button", { name: "Consultar novamente" }),
    ).toBeVisible();
    await panel.getByRole("button", { name: "Editar respostas" }).click();
    await expect(page.getByRole("radio", { name: /CS2/ })).toBeFocused();
    await expect(page.getByRole("textbox")).toHaveValue("5.000,00");
  });
}

const endpoint = "**/api/modo-guiado/consulta";

test("E12 interrompe a espera no prazo e recupera a mesma solicitação sem criar outra tentativa", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const held = Promise.withResolvers<void>();
  const attempts: string[] = [];
  await page.route(endpoint, async (route) => {
    attempts.push(route.request().postData() ?? "");
    if (attempts.length === 1) {
      await held.promise;
      await route.abort();
    } else {
      await route.continue();
    }
  });
  const start = new Date("2026-12-13T14:00:00Z");
  await page.clock.install({ time: start });
  await page.goto(guided + "5000");
  const budget = page.getByRole("textbox");
  await expect(budget).toHaveValue("5.000,00");
  await page.clock.pauseAt(new Date(start.getTime() + 60000));
  try {
    const submit = page.getByRole("button", { name: "Encontrar meu PC" });
    await submit.evaluate((button) =>
      button.scrollIntoView({ block: "center" }),
    );
    await submit.press("Enter");
    await expect.poll(() => attempts.length).toBe(1);
    await expect(
      page.getByRole("button", { name: "Procurando configuração…" }),
    ).toBeVisible();
    const skeleton = page.getByRole("region", {
      name: "Procurando configuração…",
    });
    await page.clock.runFor(299);
    await expect(skeleton).toHaveCount(0);
    await page.clock.runFor(1);
    await expect(skeleton).toBeVisible();
    const delayed = page.getByText(
      "Ainda estamos consultando as configurações…",
      { exact: true },
    );
    await page.clock.runFor(2699);
    await expect(delayed).toHaveCount(0);
    await page.clock.runFor(1);
    await expect(delayed).toBeInViewport({ ratio: 1 });
    const header = page.getByRole("navigation", {
      name: "Navegação principal",
    });
    const bar = await header.boundingBox();
    const notice = await delayed.boundingBox();
    expect(bar && notice && notice.y >= bar.y + bar.height).toBe(true);
    await expect(
      page.getByRole("button", { name: "Procurando configuração…" }),
    ).toBeFocused();
    const retry = page.getByRole("button", { name: "Tentar novamente" });
    await page.clock.runFor(6999);
    await expect(retry).toHaveCount(0);
    await page.clock.runFor(1);
    await expect(retry).toBeVisible();
    await expect(budget).toBeEnabled();
    await page.clock.resume();
    await retry.press("Enter");
    await expect(
      page.getByRole("heading", { name: "Configuração recomendada" }),
    ).toBeFocused();
    expect(attempts).toHaveLength(2);
    expect(attempts[0]).toBeTruthy();
    expect(attempts[1]).toBe(attempts[0]);
  } finally {
    held.resolve();
  }
});

test("só repete automaticamente uma falha transitória e mantém a solicitação na recuperação", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 240 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const bodies: (string | null)[] = [];
  await page.route(endpoint, async (route) => {
    bodies.push(route.request().postData());
    if (bodies.length <= 2) await route.fulfill({ status: 503 });
    else await route.continue();
  });
  await page.goto(guided + "5000");
  await page.getByRole("textbox").press("Enter");
  const errorHeading = page.getByRole("heading", {
    name: "Não conseguimos consultar as configurações",
  });
  await expect(errorHeading).toBeFocused();
  await expect(errorHeading).toBeInViewport({ ratio: 1 });
  expect(bodies).toHaveLength(2);
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(
    page.getByRole("heading", { name: "Configuração recomendada" }),
  ).toBeFocused();
  expect(bodies[0]).toBeTruthy();
  expect(bodies).toEqual(Array(3).fill(bodies[0]));
});

test("não repete automaticamente uma resposta inválida e preserva os dados na atualização", async ({
  page,
}) => {
  const requests: (string | null)[] = [];
  await page.route(endpoint, async (route) => {
    requests.push(route.request().postData());
    if (requests.length === 1)
      await route.fulfill({ json: { status: "recommended" } });
    else await route.continue();
  });
  await page.goto(guided + "5000");
  const budget = page.getByRole("textbox");
  await budget.press("Enter");
  await expect(
    page.getByText("Não conseguimos confirmar esta configuração."),
  ).toBeVisible();
  expect(requests).toHaveLength(1);
  await page.getByRole("button", { name: "Atualizar consulta" }).click();

  await expect(
    page.getByRole("heading", { name: "Configuração recomendada" }),
  ).toBeFocused();
  expect(requests[0]).toBeTruthy();
  expect(requests).toEqual([requests[0], requests[0]]);
});

test("mantém o formulário disponível sem conexão e permite tentar novamente ao reconectar", async ({
  page,
  context,
}) => {
  await page.goto(guided + "5000");
  const budget = page.getByRole("textbox");
  await expect(budget).toHaveValue("5.000,00");
  await context.setOffline(true);
  try {
    await budget.press("Enter");
    await expect(
      page.getByText("Verifique sua conexão com a internet."),
    ).toBeVisible();
    await expect(budget).toHaveValue("5.000,00");
    await expect(budget).toBeEditable();
  } finally {
    await context.setOffline(false);
  }
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(
    page.getByRole("heading", { name: "Configuração recomendada" }),
  ).toBeFocused();
});

test("aguarda a hidratação sem enviar as preferências por navegação nativa", async ({
  page,
}) => {
  const ready = Promise.withResolvers<void>();
  await page.route("**/_next/**/*.js*", async (route) => {
    await ready.promise;
    await route.continue();
  });
  const path = guided + "5000&guiadoCenario=recuperacao-manual";
  await page.goto(path, { waitUntil: "commit" });
  const submit = page.getByRole("button", { name: "Encontrar meu PC" });
  try {
    await expect(submit).toBeDisabled();
    await page.getByRole("textbox").press("Enter");
    await expect(page).toHaveURL(path);
  } finally {
    ready.resolve();
  }
  await expect(submit).toBeEnabled();
  await submit.press("Enter");
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(
    page.getByRole("heading", { name: "Configuração recomendada" }),
  ).toBeFocused();
  await expect(page).toHaveURL(guided + "5000");
});

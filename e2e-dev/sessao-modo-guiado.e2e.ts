import { expect, test, type Page } from "@playwright/test";

import { observeAttempts } from "./guided-attempts";

const start = "/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4500";
async function submit(page: Page, scenario = "") {
  await page.goto(start + scenario);
  await page.getByRole("button", { name: "Encontrar meu PC" }).click();
  await expect(
    page.getByRole("heading", { name: "Configuração recomendada" }),
  ).toBeVisible();
}
async function selectStore(page: Page) {
  await page.getByRole("button", { name: "Ver ofertas das peças" }).click();
  const cpu = page.getByRole("article", { name: /Processador A/ });
  await cpu.getByText("Ver mais 1 oferta").click();
  const choice = cpu.getByRole("radio", { name: /Loja B/ });
  await choice.check();
  return { choice, exit: cpu.getByRole("button", { name: /Ir para Loja B/ }) };
}

test(
  "E13 restaura a loja confirmada da aba só após conferir a torre, sem simular saída",
  { tag: "@smoke" },
  async ({ page, context }) => {
    await submit(page);
    const { choice, exit } = await selectStore(page);
    await page.getByRole("button", { name: "Confirmar escolha" }).click();
    await expect(exit).toBeEnabled();
    const pending = Promise.withResolvers<void>();
    await page.route(
      "**/api/modo-guiado/reconferencia",
      async (route) => {
        await pending.promise;
        await route.continue();
      },
      { times: 1 },
    );
    const check = page.waitForRequest("**/api/modo-guiado/reconferencia", {
      timeout: 6000,
    });
    try {
      await page.reload();
      await check;
      await expect(
        page.getByRole("button", { name: /Ir para Loja/, disabled: false }),
      ).toHaveCount(0);
    } finally {
      pending.resolve();
    }
    await expect(choice).toBeChecked();
    await expect(exit).toBeEnabled();
    await expect(
      page.getByRole("status", { name: "Totais da comparação" }),
    ).toContainText("4.530,00");
    expect(context.pages()).toHaveLength(1);
  },
);

test("E13 preserva os três envios no histórico, inclusive após recarregar o documento", async ({
  page,
  context,
}) => {
  const ids = observeAttempts(page);
  await submit(page);
  const budget = page.getByRole("textbox");
  const profile = page.getByRole("region", {
    name: "Configuração recomendada",
  });
  const update = page.getByRole("button", { name: "Atualizar recomendação" });
  await budget.fill("5000");
  await update.click();
  await page.getByRole("button", { name: "Ver peças separadas" }).click();
  await expect(profile.getByText(/Torre B/).first()).toBeVisible();
  await page.getByRole("radio", { name: "Valorant" }).press("Space");
  await update.click();
  await page.getByRole("button", { name: "Ver peças separadas" }).click();
  await expect(profile).toContainText("Valorant · Mais FPS");
  const url = page.url();
  expect(new URL(url).search).toBe(
    "?jogo=valorant&prioridade=fluidez&orcamento=5000",
  );
  const other = await context.newPage();
  await other.goto(url);
  await expect(
    other.getByRole("button", { name: "Encontrar meu PC" }),
  ).toBeEnabled();
  await expect(other.getByRole("textbox")).toHaveValue("5.000,00");
  await expect(
    other.getByRole("heading", { name: "Configuração recomendada" }),
  ).toHaveCount(0);
  await other.close();
  const originals = ids.slice();
  expect(new Set(originals).size).toBe(3);
  for (const [move, index] of [
    ["reload", 2],
    ["goBack", 1],
    ["reload", 1],
    ["goBack", 0],
    ["reload", 0],
    ["goForward", 1],
    ["goForward", 2],
  ] as const) {
    const previous = ids.length;
    await page[move]();
    await expect.poll(() => ids.length).toBe(previous + 1);
    expect(ids.at(-1)).toBe(originals[index]);
    await expect(profile).toContainText(
      index === 2 ? "Valorant · Mais FPS" : "CS2 · Mais FPS",
    );
    await expect(budget).toHaveValue(index === 0 ? "4.500,00" : "5.000,00");
  }
});

test("Avançar à entrada do painel não impede retornar à consulta anterior", async ({
  page,
}) => {
  await submit(page);
  await page.getByRole("button", { name: "Minha Build", exact: true }).click();
  await page.goBack();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.goForward();
  const profile = page.getByRole("region", {
    name: "Configuração recomendada",
  });
  await expect(profile).toContainText("CS2 · Mais FPS");
  await page.getByRole("radio", { name: "Valorant" }).press("Space");
  await page.getByRole("button", { name: "Atualizar recomendação" }).click();
  await expect(profile).toContainText("Valorant · Mais FPS");
  await page.goBack();
  await expect(page).toHaveURL(start);
  await expect(profile).toContainText("CS2 · Mais FPS");
});

test("editar suspende saídas, descartar e desfazer preservam a escolha confirmada", async ({
  page,
}) => {
  await submit(page);
  const { choice, exit } = await selectStore(page);
  await page.getByRole("button", { name: "Confirmar escolha" }).click();
  await page.getByRole("radio", { name: "Valorant" }).press("Space");
  await expect(exit).toBeDisabled();
  await expect(page).toHaveURL(start);
  const build = page.getByRole("button", { name: "Minha Build", exact: true });
  await build.click();
  await expect(page.getByRole("dialog", { name: "Minha Build" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(build).toBeFocused();
  await expect(page.getByRole("radio", { name: "Valorant" })).toBeChecked();
  await expect(exit).toBeDisabled();
  await page.getByRole("button", { name: "Descartar alterações" }).click();
  await expect(choice).toBeChecked();
  await expect(exit).toBeEnabled();
  await page.getByRole("radio", { name: "Estudar e trabalhar" }).press("Space");
  await expect(exit).toHaveCount(0);
  await page.getByRole("button", { name: "Descartar alterações" }).click();
  await expect(choice).toBeChecked();
  await expect(exit).toBeEnabled();
  await page.getByRole("button", { name: "Limpar respostas" }).click();
  await expect(page).toHaveURL("/modo-guiado");
  await expect(page.getByRole("textbox")).toHaveValue("");
  await expect(exit).toHaveCount(0);
  await page.getByRole("button", { name: "Desfazer" }).click();
  await expect(page).toHaveURL(start);
  await expect(choice).toBeChecked();
  await expect(exit).toBeEnabled();
});

test("a recarga não confirma o excesso pendente nem mudanças posteriores da loja", async ({
  page,
}) => {
  await submit(page);
  const { exit } = await selectStore(page);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Confirmar escolha" }),
  ).toBeVisible();
  await expect(exit).toBeDisabled();
  await submit(page, "&guiadoCenario=price-increases-on-exit");
  await page.reload();
  const changed = page.getByRole("heading", { name: "As condições mudaram" });
  await expect(changed).toBeFocused();
  await expect(changed).toHaveAccessibleDescription(/Módulo DDR4.*preço mudou/);
  await page.reload();
  await expect(changed).toBeFocused();
  await expect(changed).toHaveAccessibleDescription(/Módulo DDR4.*preço mudou/);
  await expect(
    page.getByRole("button", { name: /Ir para Loja/ }).first(),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Confirmar novas condições" }).click();
  await page.reload();
  await expect(
    page.getByRole("button", { name: /Ir para Loja/ }).first(),
  ).toBeEnabled();
  await expect(changed).toHaveCount(0);
});

test(
  "E2E-10 @recovery-expired /modo-guiado [offer-expires-on-exit] · oferta vencida na recuperação pode tornar o orçamento insuficiente antes das 24 h da tentativa",
  { tag: "@smoke" },
  async ({ page }) => {
    await submit(page, "&guiadoCenario=offer-expires-on-exit");
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Orçamento insuficiente" }),
    ).toBeFocused();
    await expect(page.getByText(/Falta R\$\s*30,00/)).toBeVisible();
    await page.getByRole("radio", { name: "Valorant" }).press("Space");
    await expect(
      page.getByRole("button", { name: "Consultar novamente" }),
    ).toBeDisabled();
    await expect(page.getByText(/Esta consulta é para CS2/)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Ir para Loja/ }),
    ).toHaveCount(0);
  },
);

test(
  "E2E-11 @session-theme a montagem sobrevive à mudança de tema, edição e expiração da tentativa em 24 h",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.goto("/design-system/minha-build");
    await page.getByRole("button", { name: "Adicionar SSD NVMe" }).click();
    await expect(
      page.getByRole("button", { name: "Adicionado: SSD NVMe" }),
    ).toBeVisible();
    await page.goto("/");
    await page.getByRole("button", { name: "Alabaster, tema claro" }).click();
    await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
    const now = Date.now();
    await page.clock.setFixedTime(now);
    await submit(page);
    await page.getByRole("radio", { name: "Valorant" }).press("Space");
    await expect(page.getByRole("radio", { name: "Valorant" })).toBeChecked();
    await expect(
      page.getByRole("button", { name: "Minha Build 1 modelo" }),
    ).toBeVisible();
    await page.clock.setFixedTime(now + 86400000 - 1);
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Configuração recomendada" }),
    ).toBeVisible();
    await page.clock.setFixedTime(now + 86400000);
    await page.reload();
    await expect(page.getByText(/Sua consulta anterior expirou/)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Encontrar meu PC" }),
    ).toBeEnabled();
    await expect(page.getByRole("textbox")).toHaveValue("4.500,00");
    await expect(
      page.getByRole("heading", { name: "Configuração recomendada" }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: "Minha Build 1 modelo" }).click();
    await expect(
      page
        .getByRole("dialog", { name: "Minha Build" })
        .getByRole("article", { name: /SSD NVMe/ }),
    ).toBeVisible();
  },
);

for (const mode of ["ausente", "bloqueado", "inválido"] as const) {
  test(
    "dados da aba com armazenamento " + mode + " não impedem nova consulta",
    async ({ page }) => {
      if (mode === "bloqueado")
        await page.addInitScript(() => {
          Object.defineProperty(window, "sessionStorage", {
            get() {
              throw new DOMException("Acesso negado", "SecurityError");
            },
          });
        });
      await submit(page);
      if (mode !== "bloqueado")
        await page.addInitScript((mode) => {
          for (const key of Object.keys(sessionStorage)) {
            if (mode === "ausente") sessionStorage.removeItem(key);
            else sessionStorage.setItem(key, "{");
          }
        }, mode);
      await page.reload();
      await expect(page.getByRole("textbox")).toHaveValue("4.500,00");
      await page.getByRole("button", { name: "Encontrar meu PC" }).click();
      await expect(
        page.getByRole("heading", { name: "Configuração recomendada" }),
      ).toBeVisible();
    },
  );
}

test("restaura foco e posição da oferta ao voltar de outro documento", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await submit(page);
  await page.getByRole("button", { name: "Ver ofertas das peças" }).click();
  const exit = page
    .getByRole("article", { name: /SSD NVMe/ })
    .getByRole("button", { name: /Ir para Loja A/ });
  await exit.focus();
  await exit.evaluate((e) => e.scrollIntoView({ block: "center" }));
  const top = await page.evaluate(() => window.scrollY);
  await page.goto("/como-funciona");
  await page.goBack();
  await expect(exit).toBeFocused();
  await expect(exit).toBeInViewport({ ratio: 1 });
  await expect
    .poll(async () =>
      Math.abs((await page.evaluate(() => window.scrollY)) - top),
    )
    .toBeLessThan(4);

  await page.setViewportSize({ width: 1351, height: 740 });
  const privacy = page
    .getByRole("contentinfo")
    .getByRole("link", { name: /Privacidade/i });
  await privacy.focus();
  await privacy.evaluate((e) => e.scrollIntoView());
  await page.goto("/como-funciona");
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goBack();
  await expect(privacy).toBeFocused();
  await expect(privacy).toBeInViewport({ ratio: 1, timeout: 2000 });
});

test("o timeout da restauração preserva a escolha e permite repetir a conferência", async ({
  page,
  context,
}) => {
  await submit(page);
  const { choice, exit } = await selectStore(page);
  await page.getByRole("button", { name: "Confirmar escolha" }).click();
  await expect(exit).toBeEnabled();
  const release = Promise.withResolvers<void>();
  const late = Promise.withResolvers<void>();
  await page.route(
    "**/api/modo-guiado/reconferencia",
    async (route) => {
      await release.promise;
      await route.fulfill({ status: 503 });
      late.resolve();
    },
    { times: 1 },
  );
  try {
    await page.reload();
    await expect(
      page.getByText(/Conferindo as ofertas da consulta anterior/),
    ).toBeVisible();
    await expect(exit).toHaveCount(0);
    await expect(
      page.getByRole("heading", {
        name: "Não conseguimos recuperar as ofertas",
      }),
    ).toBeFocused({ timeout: 15_000 });
    await expect(exit).toHaveCount(0);
    await page.getByRole("button", { name: "Conferir novamente" }).click();
    await expect(exit).toBeEnabled();
  } finally {
    release.resolve();
  }
  await late.promise;
  await expect(choice).toBeChecked();
  await expect(exit).toBeEnabled();
  expect(context.pages()).toHaveLength(1);
});

test("uma falha na reconferência não libera a saída ao restaurar", async ({
  page,
  context,
}) => {
  await submit(page);
  await page.route(
    "**/api/modo-guiado/reconferencia",
    (route) => route.abort(),
    { times: 1 },
  );
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Não conseguimos recuperar as ofertas" }),
  ).toBeFocused();
  await expect(page.getByRole("button", { name: /Ir para Loja/ })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Conferir novamente" }).click();
  await expect(
    page.getByRole("heading", { name: "Configuração recomendada" }),
  ).toBeVisible();
  expect(context.pages()).toHaveLength(1);
});

test("o link copiado não recupera dados mesmo quando a nova aba herda o armazenamento", async ({
  page,
}) => {
  await submit(page);
  const popup = page.waitForEvent("popup");
  await page.evaluate(() => window.open(location.href, "_blank") !== null);
  const tab = await popup;
  await expect(
    tab.getByRole("button", { name: "Encontrar meu PC" }),
  ).toBeEnabled();
  await expect(tab.getByRole("textbox")).toHaveValue("4.500,00");
  await expect(
    tab.getByRole("heading", { name: "Configuração recomendada" }),
  ).toHaveCount(0);
});

for (const { study, failure } of [
  { study: false, failure: false },
  { study: false, failure: true },
  { study: true, failure: true },
]) {
  test(`${failure ? "erro" : "sucesso"} tardio de CS2 não altera ${study ? "estudo" : "Valorant"}, foco ou contagem`, async ({
    page,
  }) => {
    const attempts = observeAttempts(page);
    const delayed = Promise.withResolvers<void>();
    const requested = Promise.withResolvers<void>();
    const released = Promise.withResolvers<void>();
    await page.route(
      "**/api/modo-guiado/consulta",
      async (route) => {
        const response = await route.fetch();
        requested.resolve();
        await delayed.promise;
        try {
          if (failure) await route.fulfill({ status: 503, body: "" });
          else await route.fulfill({ response });
        } finally {
          released.resolve();
        }
      },
      { times: 1 },
    );
    await page.goto(start);
    await page.getByRole("button", { name: "Encontrar meu PC" }).click();
    const heading = page.getByRole("heading", {
      name: "Configuração recomendada",
    });
    const result = page.getByRole("region", {
      name: "Configuração recomendada",
    });
    const profile = study ? "Multitarefa" : "Valorant · Mais FPS · 1080p";
    try {
      await requested.promise;
      for (const name of study
        ? ["Estudar e trabalhar", "Multitarefa"]
        : ["Valorant"])
        await page.getByRole("radio", { name }).press("Space");
      if (study) await page.getByRole("textbox").fill("4620");
      await page
        .getByRole("button", { name: "Atualizar recomendação" })
        .click();
      await expect(result).toContainText(profile);
      await expect(heading).toBeFocused();
    } finally {
      delayed.resolve();
    }
    await released.promise;
    await expect(page).toHaveURL(
      study
        ? "/modo-guiado?uso=estudo&perfil=multitarefa&orcamento=4620"
        : start.replace("cs2", "valorant"),
    );
    await expect(result).toContainText(profile);
    await expect(heading).toBeFocused();
    expect(attempts).toHaveLength(2);
    expect(new Set(attempts).size).toBe(2);
  });
}

test("ao retomar, atualiza o mínimo sem trocar a loja escolhida nem duplicar a tentativa", async ({
  page,
  context,
}) => {
  const attempts = observeAttempts(page);
  await submit(page, "&guiadoCenario=cheaper-unselected-offer");
  const { choice, exit } = await selectStore(page);
  await page.getByRole("button", { name: "Confirmar escolha" }).click();
  await expect(exit).toBeEnabled();
  const totals = page.getByRole("status", { name: "Totais da comparação" });
  await expect(totals).toContainText(/4\.420,00.*4\.530,00/);

  await page.reload();
  await expect(totals).toContainText(/4\.400,00.*4\.530,00/);
  await expect(choice).toBeChecked();
  await expect(exit).toBeEnabled();
  expect(attempts[0]).toBeTruthy();
  expect(attempts.length).toBeGreaterThan(1);
  expect(new Set(attempts).size).toBe(1);
  expect(context.pages()).toHaveLength(1);
});

test("Comparação e detalhe mantêm a oferta escolhida ao explorar uma placa dedicada", async ({
  page,
}) => {
  await submit(page);
  const { choice } = await selectStore(page);
  await page.getByRole("button", { name: "Confirmar escolha" }).click();
  const button = page.getByRole("button", {
    name: "Adicionar placa de vídeo dedicada",
  });
  await button.click();
  const region = page.getByRole("region", { name: "Seleção de peça" });
  await expect(region).toContainText("4.530,00");
  const options = page.getByRole("checkbox", { name: /Comparar/ });
  await options.first().check();
  await options.nth(1).check();
  await page.getByRole("button", { name: "Comparar", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Comparar modelos" })
    .getByRole("link")
    .first()
    .click();
  const back = page.getByRole("link", { name: "Voltar à busca" });
  await expect(back).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Adicionar à Minha Build/ }),
  ).toHaveCount(0);
  const prior = await page.evaluate(() => {
    const key = "kurotech.search.return.v1";
    const previous = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    return previous;
  });
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Adicionar à Minha Build/ }),
  ).toHaveCount(0);
  await page.evaluate((saved) => {
    if (saved) sessionStorage.setItem("kurotech.search.return.v1", saved);
  }, prior);
  await page.reload();
  await back.click();
  await expect(region).toContainText("4.530,00");
  await page.getByRole("button", { name: /Cancelar seleção/ }).click();
  await expect(button).toBeFocused();
  await expect(choice).toBeChecked();
  await expect(
    page.getByRole("status", { name: "Totais da comparação" }),
  ).toContainText("4.530,00");
});

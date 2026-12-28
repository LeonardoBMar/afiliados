import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";
import { test } from "./local-commerce";

import { compare } from "./guided-comparison";

test(
  "E10 confere a memória ao sair pelo SSD e exige nova escolha",
  { tag: "@smoke" },
  async ({ page, context }) => {
    const { offers, exit } = await compare(page, "price-increases-on-exit");
    const totals = offers.getByRole("status", { name: "Totais da comparação" });
    await expect(totals).toHaveAttribute("aria-atomic", "true");
    await expect(totals).toHaveAttribute("aria-relevant", "additions");
    await exit.press("Enter");
    await expect(totals).toContainText(/4\.430,00.*70,00 abaixo/);
    const warning = page.getByRole("heading", { name: "As condições mudaram" });
    await expect(warning).toBeFocused();
    await expect(warning).toHaveAccessibleDescription(
      /Módulo DDR4.*560,00.*570,00.*Confirme sua escolha/,
    );
    await expect(
      offers.getByRole("region", { name: "As condições mudaram" }),
    ).toContainText("Módulo DDR4");
    await expect(
      offers.getByRole("region", { name: "As condições mudaram" }),
    ).toContainText(/560,00.*570,00/);
    const report = await new AxeBuilder({ page })
      .include(`[id="${await offers.getAttribute("id")}"]`)
      .analyze();
    expect(report.violations).toEqual([]);
    await expect(exit).toBeDisabled();
    expect(context.pages()).toHaveLength(1);
    await page
      .getByRole("button", { name: "Confirmar novas condições" })
      .click();
    const popup = page.waitForEvent("popup");
    await exit.click();
    const destination = await popup;
    await expect(destination).toHaveURL("/modo-guiado/saida");
    await expect(
      destination.getByRole("heading", { name: "Saída simulada" }),
    ).toBeVisible();
    expect(
      await destination.evaluate(() => [document.referrer, window.opener]),
    ).toEqual(["", null]);
    await destination.close();
    await page.bringToFront();
    await expect(exit).toBeFocused();
  },
);

for (const [scenario, reason] of [
  ["price-decreases-on-exit", "preço mudou"],
  ["same-price-new-store", "loja mudou"],
  ["affiliate-status-changes", "vínculo de afiliado mudou"],
  ["destination-changes-on-exit", "destino mudou"],
] as const) {
  test("E10 interrompe a saída por " + scenario, async ({ page, context }) => {
    const { offers, exit } = await compare(page, scenario);
    await exit.click();
    await expect(
      offers.getByRole("region", { name: "As condições mudaram" }),
    ).toContainText(reason);
    await expect(exit).toBeDisabled();
    expect(context.pages()).toHaveLength(1);
  });
}

test("E11 retira a torre e permite revisar outra configuração completa", async ({
  page,
  context,
}) => {
  const { exit, offers } = await compare(page, "configuration-withdrawn");
  await exit.click();
  await expect(
    offers.getByRole("heading", { name: "A configuração mudou" }),
  ).toBeFocused();
  await expect(page.getByText(/Torre B/).first()).toBeVisible();
  await expect(
    offers.getByRole("button", { name: /Ir para/ }).first(),
  ).toBeDisabled();
  expect(context.pages()).toHaveLength(1);
});

for (const [scenario, title] of [
  ["all-configurations-withdrawn", "Configuração indisponível"],
  ["offer-expires-on-exit", "Orçamento insuficiente"],
] as const) {
  const expiresOnExit = scenario === "offer-expires-on-exit";
  const journey = expiresOnExit
    ? "E2E-10 @exit-expired /modo-guiado [" + scenario + "] · "
    : "";
  test(
    journey + "E11 interrompe e apresenta " + title,
    { tag: expiresOnExit ? "@smoke" : [] },
    async ({ page, context }) => {
      const { exit } = await compare(page, scenario);
      await exit.click();
      await expect(page.getByRole("heading", { name: title })).toBeFocused();
      await expect(page.getByText(/Saída interrompida/)).toBeVisible();
      if (expiresOnExit) {
        await expect(
          page.getByRole("definition").filter({ hasText: /4\.530,00/ }),
        ).toBeVisible();
        await expect(page.getByText(/Falta R\$\s*30,00/)).toBeVisible();
      }
      await expect(exit).toHaveCount(0);
      expect(context.pages()).toHaveLength(1);
    },
  );
}

test("uma falha suspende as saídas e permite repetir a mesma conferência", async ({
  page,
  context,
}) => {
  const { exit, offers } = await compare(page, "available");
  await page.route(
    "**/api/modo-guiado/reconferencia",
    (route) => route.abort(),
    { times: 1 },
  );
  await exit.click();
  await expect(
    offers.getByRole("heading", { name: "Saída interrompida" }),
  ).toBeFocused();
  await expect(exit).toBeDisabled();
  expect(context.pages()).toHaveLength(1);
  await expect(
    offers.getByRole("heading", { name: "Saída interrompida" }),
  ).toHaveAccessibleDescription(/Não conseguimos conferir.*Confira novamente/);
  await offers.getByRole("button", { name: "Conferir novamente" }).click();
  await expect(exit).toBeFocused();
  await expect(offers.getByText(/Condições conferidas/)).toBeVisible();
  expect(context.pages()).toHaveLength(1);
  const opened = page.waitForEvent("popup");
  await exit.click();
  await expect(await opened).toHaveURL("/modo-guiado/saida");
});

for (const scenario of [
  "offer-before-expiry-on-exit",
  "offer-renewed-on-exit",
  "cheaper-unselected-offer",
]) {
  test("preserva a seleção válida em " + scenario, async ({ page }) => {
    const { exit, offers } = await compare(page, scenario);
    const popup = page.waitForEvent("popup");
    await exit.click();
    await expect(await popup).toHaveURL("/modo-guiado/saida");
    const memory = offers.getByRole("article", { name: /Módulo DDR4/ });
    await expect(memory).toContainText("Loja A");
    if (scenario === "offer-renewed-on-exit")
      await expect(memory).toContainText("11:30");
    if (scenario === "cheaper-unselected-offer") {
      await expect(offers).toContainText(/4\.400,00.*4\.420,00/);
      await expect(memory).toContainText("560,00");
    }
  });
}

test("aceita a loja afiliada somente depois de confirmar o excesso", async ({
  page,
}) => {
  const { offers } = await compare(page, "available");
  const cpu = offers.getByRole("article", { name: /Processador A/ });
  await cpu.getByText("Ver mais 1 oferta").click();
  await cpu.getByRole("radio", { name: /Loja B/ }).check();
  const leave = cpu.getByRole("button", { name: /Ir para Loja B.*nova aba/ });
  await expect(leave).toBeDisabled();
  await expect(leave).toHaveAccessibleDescription(
    /Link de afiliado Podemos receber comissão/,
  );
  await offers.getByRole("button", { name: "Confirmar escolha" }).click();
  const popup = page.waitForEvent("popup");
  await leave.click();
  await expect(await popup).toHaveURL("/modo-guiado/saida");
  await expect(offers).toContainText("4.530,00");
});

test("o prazo da reconferência interrompe a saída e permite conferir sem abrir aba", async ({
  page,
  context,
}) => {
  const { exit, offers } = await compare(page, "available");
  const release = Promise.withResolvers<void>();
  const endpoint = "**/api/modo-guiado/reconferencia";
  await page.route(
    endpoint,
    async (route) => {
      await release.promise;
      await route.abort();
    },
    { times: 1 },
  );
  try {
    await exit.click();
    await expect(offers.getByText(/Conferindo as ofertas/)).toBeVisible();
    await expect(
      offers.getByRole("heading", { name: "Saída interrompida" }),
    ).toBeFocused({ timeout: 15_000 });
    await expect(exit).toBeDisabled();
  } finally {
    release.resolve();
  }
  await offers.getByRole("button", { name: "Conferir novamente" }).click();
  await expect(offers.getByText(/Condições conferidas/)).toBeVisible();
  await expect(exit).toBeFocused();
  expect(context.pages()).toHaveLength(1);
});

test("editar respostas cancela uma saída em andamento", async ({
  page,
  context,
}) => {
  const { exit, offers } = await compare(page, "available");
  const handled = Promise.withResolvers<void>();
  let release!: () => void;
  const paused = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/modo-guiado/reconferencia", async (route) => {
    const response = await route.fetch();
    await paused;
    await route.fulfill({ response });
    handled.resolve();
  });
  await exit.click();
  await expect(offers.getByText(/Conferindo as ofertas/)).toBeVisible();
  try {
    await page.getByRole("radio", { name: "Melhor imagem" }).press("Space");
  } finally {
    release();
  }
  await handled.promise;
  await expect(offers.getByText(/Conferindo as ofertas/)).toHaveCount(0);
  await expect(exit).toBeDisabled();
  expect(context.pages()).toHaveLength(1);
});

test(
  "E2E-07 @guided-purchase compara na mesma tentativa e retira a diferença sem preço",
  { tag: "@smoke" },
  async ({ page }) => {
    let reads = 0;
    page.on("request", (request) => {
      if (new URL(request.url()).pathname === "/api/modo-guiado/consulta")
        reads++;
    });
    await page.goto(
      "/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4750&guiadoCenario=comparar-compras",
    );
    await page.getByRole("button", { name: "Encontrar meu PC" }).click();
    const comparison = page.getByRole("region", {
      name: "PC montado ou peças?",
    });
    await expect(comparison).toContainText(/4[.]490,00.*4[.]220,00/);
    await expect(comparison).toContainText(/Diferença no PIX.*270,00/);
    await page
      .getByRole("button", { name: "Ver peças separadas" })
      .press("Enter");
    await expect(comparison).toContainText("270,00");
    await page.getByRole("button", { name: "Ver ofertas das peças" }).click();
    const memory = page
      .getByRole("region", { name: "Ofertas das peças" })
      .getByRole("article", { name: /Módulo DDR4/ });
    await memory.getByText("Ver mais 1 oferta", { exact: true }).click();
    await memory.getByRole("radio", { name: /Escolher Loja B/ }).check();
    await expect(comparison).toContainText("2 lojas · 2 vendedores");
    await expect(comparison).toContainText(/Diferença no PIX.*260,00/);
    await page.getByRole("button", { name: "Confirmar escolha" }).click();
    await page.getByRole("button", { name: "Ver PC montado" }).click();
    await expect(comparison).toContainText("4.230,00");
    await page.getByRole("button", { name: "Ver peças separadas" }).click();
    expect(reads).toBe(1);
    await page
      .getByRole("region", { name: "Ofertas das peças" })
      .getByRole("article", { name: /SSD NVMe/ })
      .getByRole("button", { name: /Ir para Loja A.*nova aba/ })
      .click();
    await expect(
      page.getByText(/Peças indisponíveis|Configuração indisponível/).first(),
    ).toBeVisible();
    await expect(page.getByText(/Diferença no PIX/)).toHaveCount(0);
  },
);

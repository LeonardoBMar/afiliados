import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";
import { test } from "./local-commerce";
import type { Page } from "@playwright/test";
function restore(page: Page, models: string[]) {
  return page.addInitScript((ids) => {
    if (localStorage.getItem("kurotech:minha-build")) return;
    localStorage.setItem(
      "kurotech:minha-build",
      JSON.stringify({
        formatVersion: 1,
        editRevision: 1,
        updatedAt: "2026-04-20T10:00:00.000Z",
        budgetCents: 450000,
        items: ids.map((modelId) => ({
          kind: "component",
          modelId,
          mode: modelId === "motherboard" ? "reuse" : "buy",
          quantity: modelId === "flux-d32" ? 3 : 1,
        })),
      }),
    );
  }, models);
}
test("Bancada vazia oferece posições e acesso ao Guiado", async ({ page }) => {
  await page.goto("/bancada");
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: /Modo Guiado/ })).toHaveAttribute(
    "href",
    "/modo-guiado",
  );
  await main.getByRole("link", { name: "Escolher Processador" }).click();
  await page.waitForURL(/\/busca\?categoria=cpu&origem=bancada/);
  await expect(
    page.getByRole("heading", { name: "Bancada · Processador" }),
  ).toBeVisible();
});
test("Bancada recupera a montagem e explica uma única ocorrência de slots", async ({
  page,
}) => {
  await restore(page, ["motherboard", "flux-d32"]);
  await page.goto("/bancada");
  await expect(
    page.getByRole("main").getByText("Já possuo", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/1 conflito ·/)).toBeVisible();
  await page.getByRole("button", { name: /Diagnóstico da montagem/ }).click();
  const panel = page.getByRole("dialog", { name: "Diagnóstico da montagem" });
  await expect(panel.getByText(/precisa de 6 slots/)).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(panel).not.toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.reload();
  await expect(page.getByText(/1 conflito ·/)).toBeVisible();
});
test("Bancada móvel abre a ficha pelo teclado e restaura o foco", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await restore(page, ["cpu", "motherboard", "storage"]);
  await page.goto("/bancada");
  await expect(
    page.getByText("Vídeo integrado", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Cooler incluído", { exact: true }),
  ).toBeVisible();
  await page.getByText("Ir para componente").click();
  await expect(
    page.getByRole("link", { name: "Cooler · Incluído" }),
  ).toBeVisible();
  await page.getByText("Ir para componente").click();
  const trigger = page.getByRole("button", { name: /Visão rápida de/ }).first();
  await trigger.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Ver detalhes completos" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});
test("Bancada mantém a peça e recupera os preços após falha de rede", async ({
  page,
}) => {
  await restore(page, ["storage"]);
  await page.route("**/bancada", (route) =>
    route.request().method() === "POST"
      ? route.abort("failed")
      : route.continue(),
  );
  await page.goto("/bancada");
  await expect(page.getByText(/Preços indisponíveis/)).toBeVisible();
  await expect(
    page.getByRole("table").getByText("Item da montagem"),
  ).toBeVisible();
  await page.unroute("**/bancada");
  await page.getByRole("button", { name: "Conferir novamente" }).click();
  await expect(
    page.getByRole("button", { name: /Visão rápida de SSD/ }),
  ).toBeVisible();
});
test("Bancada recupera foco se outra aba retirar a peça durante a visão rápida", async ({
  page,
  context,
}) => {
  await restore(page, ["cpu", "storage"]);
  await page.goto("/bancada");
  const trigger = page.getByRole("button", { name: /Visão rápida de SSD/ });
  await trigger.click();
  await expect(
    page.getByRole("dialog", { name: "Visão rápida" }),
  ).toBeVisible();
  const other = await context.newPage();
  await other.goto("/bancada");
  await other.evaluate(() => {
    const key = "kurotech:minha-build";
    const record = JSON.parse(localStorage.getItem(key) ?? "{}");
    record.items = record.items.slice(0, 1);
    record.editRevision++;
    localStorage.setItem(key, JSON.stringify(record));
  });
  await expect(page.locator("#posicao-storage")).toContainText(
    "Escolher Armazenamento",
  );
  await page.bringToFront();
  await page.keyboard.press("Escape");
  await expect(page.locator("#workbench")).toBeFocused();
  await other.close();
});
test("Diagnóstico mantém título e foco se outra aba remover o modelo", async ({
  page,
  context,
}) => {
  await restore(page, ["storage"]);
  await page.goto("/bancada");
  await page
    .locator("#posicao-storage")
    .getByRole("button", { name: "Verificar" })
    .click();
  const panel = page.getByRole("dialog", { name: /SSD/ });
  await expect(panel).toBeVisible();
  const other = await context.newPage();
  await other.goto("/bancada");
  await other.evaluate(() => localStorage.removeItem("kurotech:minha-build"));
  await expect(
    page.getByRole("dialog", { name: "Componente da montagem" }),
  ).toBeVisible();
  await page.bringToFront();
  await page.keyboard.press("Escape");
  await expect(page.locator("#workbench")).toBeFocused();
  await other.close();
});
test("Bancada permite recolher o resumo com pouca altura", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 360 });
  await restore(page, ["cpu", "motherboard", "storage"]);
  await page.goto("/bancada");
  await expect(
    page.getByRole("button", { name: /Diagnóstico da montagem/ }),
  ).toBeVisible();
  const summary = page.locator("[data-bench-cost] summary");
  await summary.press("Space");
  await expect(summary).toBeFocused();
  await summary.click({ timeout: 2500 });
  await expect(page.locator("[data-bench-cost]")).not.toHaveAttribute("open");
});
test("Bancada confirma o impacto dos kits antes de gravar", async ({
  page,
}) => {
  await restore(page, ["motherboard", "flux-d32"]);
  await page.goto("/bancada");
  await expect(page.getByText(/6 slots · 96 GB/)).toBeVisible();
  await page.getByRole("spinbutton", { name: /Quantidade de Flux/ }).fill("2");
  await page
    .getByRole("button", { name: /Atualizar quantidade de Flux/ })
    .click();
  await page.getByRole("button", { name: "Confirmar quantidade" }).click();
  await expect(page.getByText(/4 slots · 64 GB/)).toBeAttached();
  await page.keyboard.press("Escape");
  await expect(page.getByText(/0 conflitos ·/)).toBeVisible();
});
test("Bancada mantém opcionais e teto na restauração confirmada", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "kurotech:minha-build",
      JSON.stringify({
        formatVersion: 1,
        editRevision: 1,
        updatedAt: "2026-04-20T10:00:00.000Z",
        origin: { id: "torre-a", revision: 1 },
        profile: { game: "cs2", resolution: "1080p", priority: "fluidez" },
        items: [
          { kind: "component", mode: "reuse", modelId: "cpu", quantity: 1 },
          {
            kind: "peripheral",
            mode: "buy",
            modelId: "vector-m2",
            quantity: 1,
          },
        ],
      }),
    ),
  );
  await page.goto("/bancada");
  await page.getByText("Mais opções", { exact: true }).click();
  await expect(page.getByText(/Recomendação de origem/)).toBeVisible();
  await expect(page.getByText(/Personalizada/)).toBeVisible();
  await expect(page.getByText(/PC revisado/)).toHaveCount(0);
  await page.getByLabel(/Teto do PC/).fill("2500");
  const save = page.getByRole("button", { name: "Salvar teto" });
  await save.press("Enter");
  await expect(page.getByText(/Saldo parcial/)).toBeVisible();
  await expect(save).toBeFocused();
  await page
    .getByRole("button", { name: "Restaurar configuração recomendada" })
    .click();
  await page.getByRole("button", { name: "Confirmar restauração" }).click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem("kurotech:minha-build") ?? "{}"),
      ),
    )
    .toMatchObject({
      budgetCents: 250000,
      origin: { id: "torre-a", revision: 1 },
      items: expect.arrayContaining([
        expect.objectContaining({ modelId: "vector-m2" }),
        expect.objectContaining({ modelId: "cpu", mode: "reuse" }),
        expect.objectContaining({ modelId: "memory", quantity: 2 }),
      ]),
    });
  await expect(page.getByText(/Personalizada/)).toHaveCount(0);
  await expect(page.getByText(/PC revisado.*Torre A/)).toBeVisible();
  await expect(page.getByText(/100 FPS médios.*baixo/)).toBeVisible();
});
test("Bancada avisa da falha de persistência e permite desfazer remoção em memória", async ({
  page,
}) => {
  await restore(page, ["storage"]);
  await page.goto("/bancada");
  const remove = page.getByRole("button", { name: /Remover SSD/ });
  await expect(remove).toBeVisible();
  await page.evaluate(() => {
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "kurotech:minha-build")
        throw new DOMException("bloqueado", "QuotaExceededError");
      return save.call(this, key, value);
    };
  });
  await remove.click();
  await expect(
    page
      .getByRole("main")
      .getByText(/apenas enquanto esta página estiver aberta/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Desfazer" }).click();
  await expect(remove).toBeVisible();
});
test("Bancada reaproveita a CPU, recupera o cooler incluído e invalida desfazer obsoleto", async ({
  page,
  context,
}) => {
  await restore(page, ["cpu", "motherboard", "cooling"]);
  await page.goto("/bancada");
  const main = page.getByRole("main");
  const reuse = main.getByRole("button", {
    name: /Marcar como já possuo Processador/,
  });
  const buy = main.getByRole("button", {
    name: /Voltar a comprar Processador/,
  });
  await reuse.press("Space");
  await expect(buy).toBeFocused();
  await buy.press("Enter");
  await expect(reuse).toBeFocused();
  await reuse.press("Enter");
  await expect(buy).toBeFocused();
  await expect(
    main.getByText("Vídeo integrado", { exact: true }),
  ).toBeVisible();
  await main.getByRole("button", { name: /Remover Cooler Torre/ }).click();
  await expect(
    main.getByText("Cooler incluído", { exact: true }),
  ).toBeVisible();
  await expect(main.getByRole("button", { name: "Desfazer" })).toBeVisible();
  const other = await context.newPage();
  await other.goto("/bancada");
  await other
    .getByRole("main")
    .getByRole("button", { name: /Voltar a comprar Processador/ })
    .click();
  await expect(main.getByText(/Não foi possível desfazer/)).toBeVisible();
  await expect(main.getByRole("button", { name: "Desfazer" })).toHaveCount(0);
  await expect(
    main.getByRole("button", { name: /Marcar como já possuo Processador/ }),
  ).toBeVisible();
});
test("Bancada mantém o foco visível sob aviso de remoção e barra móvel", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 360 });
  await restore(page, ["cpu", "motherboard", "cooling"]);
  await page.goto("/bancada");
  await page
    .getByRole("button", { name: /Remover Cooler Torre/ })
    .press("Enter");
  await expect(
    page.getByText("Cooler incluído", { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: /Alternativas Cooler/ }).focus();
  for (const name of [
    /Visão rápida de Placa-mãe/,
    /Voltar a comprar Placa-mãe/,
  ]) {
    await page.keyboard.press("Tab");
    const control = page.getByRole("button", { name });
    await expect(control).toBeFocused();
    await expect
      .poll(() =>
        control.evaluate((node) => {
          const r = node.getBoundingClientRect();
          return node.contains(
            document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
          );
        }),
      )
      .toBe(true);
  }
});
test(
  "E2E-04 @bench-complete Minha Build só mostra total com composição e preços completos",
  { tag: "@smoke" },
  async ({ page }) => {
    await restore(page, [
      "cpu",
      "motherboard",
      "storage",
      "powerSupply",
      "case",
      "memory",
    ]);
    await page.goto("/busca");
    await page.getByRole("button", { name: /Minha Build 6/ }).click();
    await page.getByRole("link", { name: "Abrir na Bancada" }).click();
    await expect(page).toHaveURL(/\/bancada$/);
    const summary = page.getByRole("region", { name: "Resumo da montagem" });
    await expect(page.getByText(/Composição completa/)).toBeVisible();
    await expect(page.locator("#linha-memory")).toContainText("Sem oferta");
    await expect(summary).toContainText(/Subtotal no PIX\s*R\$\s*3\.040,00/);
    await page
      .getByRole("spinbutton", { name: /Quantidade de Módulo/ })
      .fill("2");
    await page
      .getByRole("button", { name: /Atualizar quantidade de Módulo/ })
      .click();
    await page.getByRole("button", { name: "Confirmar quantidade" }).click();
    await page.keyboard.press("Escape");
    await expect(summary).toContainText(/Total da Bancada\s*R\$\s*3\.600,00/);
    await page.reload();
    await expect(summary).toContainText(/Total da Bancada\s*R\$\s*3\.600,00/);
    await page.getByRole("button", { name: /Remover Gabinete F/ }).click();
    await expect(page.getByText(/Composição incompleta/)).toBeVisible();
    await expect(summary).toContainText(/Subtotal no PIX\s*R\$\s*2\.990,00/);
    await page.getByRole("button", { name: "Desfazer" }).click();
    await expect(summary).toContainText(/Total da Bancada\s*R\$\s*3\.600,00/);
  },
);
test.describe("Barra de custos da Bancada", () => {
  test.use({
    hasTouch: true,
    viewport: { width: 320, height: 640 },
    reducedMotion: "reduce",
  });
  test("a última posição fica acessível ao toque com o resumo recolhido", async ({
    page,
  }) => {
    await restore(page, ["memory"]);
    await page.goto("/bancada");
    const cost = page.locator("[data-bench-cost]");
    const toggle = cost.locator("summary");
    await expect(toggle).toContainText("1 preço pendente");
    const session = await page.context().newCDPSession(page);
    await session.send("Emulation.setSafeAreaInsetsOverride", {
      insets: { bottom: 24, bottomMax: 24 },
    });
    await expect(cost).toHaveCSS("padding-bottom", "36px");
    await toggle.tap();
    await expect(cost).toHaveCSS("padding-bottom", "88px");
    await expect(cost.getByText("Consumo estimado")).toBeVisible();
    await expect(cost.getByText(/Orçamento do PC/)).toBeVisible();
    await toggle.tap();
    const last = page.getByRole("link", { name: "Escolher Acessórios" });
    await last.focus();
    await expect
      .poll(() =>
        last.evaluate((node) => {
          const r = node.getBoundingClientRect();
          const top = document
            .querySelector("[data-bench-cost]")
            ?.getBoundingClientRect().top;
          return (
            top !== undefined &&
            r.bottom <= top &&
            node.contains(
              document.elementFromPoint(
                r.left + r.width / 2,
                r.top + r.height / 2,
              ),
            )
          );
        }),
      )
      .toBe(true);
    await last.tap({ timeout: 3000 });
    await expect(page).toHaveURL(/\/busca/);
  });
});
test(
  "E2E-05 @bench-replace cancela e confirma troca incompatível com retorno à posição",
  { tag: "@smoke" },
  async ({ page }) => {
    await restore(page, ["cpu", "motherboard"]);
    await page.goto("/bancada");
    const read = () =>
      page.evaluate(() => localStorage.getItem("kurotech:minha-build"));
    const before = await read();
    const summary = page.getByRole("region", { name: "Resumo da montagem" });
    await expect(summary).toContainText(/Subtotal no PIX\s*R\$\s*1\.020,00/);
    await page.getByRole("link", { name: /Trocar Processador A/ }).click();
    await expect(page).toHaveURL(/categoria=cpu&origem=bancada/);
    const option = page
      .getByRole("article")
      .filter({ hasText: /Processador B/ });
    await expect(option).toContainText(/CPU usa AM5.*AM4/);
    const change = option.getByRole("button", { name: "Substituir" });
    await change.click();
    const dialog = page.getByRole("dialog", { name: "Revisar seleção" });
    await expect(dialog).toContainText(/CPU usa AM5.*AM4/);
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    expect(await read()).toEqual(before);
    await change.click();
    await dialog.getByRole("button", { name: "Confirmar alteração" }).click();
    await expect(page).toHaveURL(/bancada#posicao-cpu/);
    await expect(page.locator("#posicao-cpu")).toBeFocused();
    await expect(
      page.getByRole("link", { name: /Trocar Processador B/ }),
    ).toBeVisible();
    await expect(page.getByText(/1 conflito ·/)).toBeVisible();
    await expect(summary).toContainText(/Subtotal no PIX\s*R\$\s*500,00/);
    await page.goto("/busca?q=placa+mãe");
    const board = page.getByRole("article").filter({ hasText: /Placa-mãe B/ });
    await expect(board).toContainText(/CPU usa AM5.*AM4/);
  },
);
test("Seleção da Bancada só restringe após confirmação e rejeita uma revisão antiga", async ({
  page,
  context,
}) => {
  await restore(page, ["cpu", "motherboard"]);
  await page.goto("/bancada");
  await page.getByRole("link", { name: /Trocar Processador A/ }).click();
  const only = page.getByRole("button", {
    name: "Mostrar somente compatíveis",
  });
  await only.click();
  await expect(
    page.getByRole("article").filter({ hasText: /Processador B/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Confirmar filtro" }).click();
  await expect(only).toHaveAttribute("aria-pressed", "true");
  const other = await context.newPage();
  await other.goto(page.url());
  await expect(other).not.toHaveURL(/origem=bancada/);
  await other.goto("/bancada");
  await other
    .getByRole("main")
    .getByRole("button", { name: /Marcar como já possuo Processador/ })
    .click();
  await expect(page.getByText(/A montagem mudou em outra aba/)).toBeVisible();
  await page.getByRole("button", { name: /Cancelar seleção/ }).click();
  await expect(page.locator("#posicao-cpu")).toBeFocused();
  await expect(
    page
      .getByRole("main")
      .getByRole("button", { name: /Voltar a comprar Processador/ }),
  ).toBeVisible();
});
for (const [slot, label, model] of [
  ["monitor", "Monitor", "Monitor Arc 24"],
  ["fan", "Ventoinha", "Ventoinha Flux 120 mm"],
] as const) {
  test(
    "Bancada seleciona " + label + " na posição correta",
    async ({ page }) => {
      await page.goto("/bancada");
      await page
        .getByRole("link", { name: "Escolher " + label })
        .press("Enter");
      const card = page.getByRole("article").filter({ hasText: model });
      await card.getByRole("button", { name: "Selecionar" }).click();
      await expect(page.locator("#posicao-" + slot)).toBeFocused();
      await expect(page.locator("#posicao-" + slot)).toContainText(model);
    },
  );
}
test("Busca livre exige reavaliação após falha e mantém a consulta", async ({
  page,
}) => {
  await restore(page, ["motherboard"]);
  await page.route("**/busca?*", (route) =>
    route.request().method() === "POST" &&
    route.request().postData()?.includes("cpu-b")
      ? route.abort("failed")
      : route.continue(),
  );
  await page.goto("/busca?q=processador");
  const action = page.locator("article [data-build-product=cpu-b]").first();
  await expect(page.getByText(/Falha ao conferir alternativas/)).toBeVisible();
  await expect(action).toBeDisabled();
  await page.unroute("**/busca?*");
  await page.getByRole("button", { name: "Reavaliar alternativas" }).click();
  await expect(action).toBeEnabled();
  await action.click();
  await expect(page.getByRole("dialog", { name: "Minha Build" })).toContainText(
    /CPU usa AM5.*AM4/,
  );
  await expect(page).toHaveURL(/q=processador/);
});
test("Busca recupera periféricos sem origem e devolve o foco ao segundo modelo", async ({
  page,
}) => {
  await page.goto("/busca?categoria=peripheral&origem=bancada");
  await expect(page).toHaveURL(/tipo=peripheral/);
  await expect(
    page.getByRole("article").filter({ hasText: "Vector M2 Wireless" }),
  ).toBeVisible();
  await page.goto("/bancada");
  for (const name of ["Vector M2 Wireless", "Axis K75 Mecânico"]) {
    await page
      .getByRole("link", { name: /(Escolher|Adicionar outro ·) Periféricos/ })
      .click();
    await page
      .getByRole("article")
      .filter({ hasText: name })
      .getByRole("button", { name: "Selecionar" })
      .click();
    await expect(
      page.getByRole("link", { name: "Trocar " + name, exact: false }),
    ).toBeVisible();
  }
  await expect(page.locator("#linha-axis-k75")).toBeFocused();
});
test("Bancada permite trocas consecutivas na mesma posição sem recarregar", async ({
  page,
}) => {
  await restore(page, ["cpu", "motherboard"]);
  await page.goto("/bancada");
  for (const [before, after] of [
    ["A", "B"],
    ["B", "A"],
    ["A", "B"],
  ] as const) {
    await page
      .getByRole("link", { name: new RegExp("Trocar Processador " + before) })
      .press("Enter");
    await page
      .getByRole("article")
      .filter({ hasText: "Processador " + after })
      .getByRole("button", { name: "Substituir" })
      .click();
    await page.getByRole("button", { name: "Confirmar alteração" }).click();
    await expect(page.locator("#posicao-cpu")).toBeFocused();
    await expect(page.locator("#posicao-cpu")).toContainText(
      "Processador " + after,
    );
  }
  await page.getByRole("link", { name: /Trocar Processador B/ }).press("Enter");
  await expect(page.getByText(/Peça atual · Processador B/)).toBeVisible();
});
const api = "/api/bancada/reconferencia";
test("Bancada muda só o preço escolhido e volta ao menor", async ({ page }) => {
  await restore(page, ["gpu-4060", "storage"]);
  await page.goto("/bancada");
  const row = page.locator("#linha-gpu-4060");
  await expect(row).toContainText("1.849,00");
  const graphics = page.locator("#posicao-graphics");
  await graphics.getByText(/Outras ofertas/).click();
  const usePrice = graphics.getByRole("button", { name: "Usar este preço" });
  await expect(usePrice).toHaveAccessibleDescription(
    /Vendido.*Conferida.*afiliado/,
  );
  await usePrice.click();
  await expect(row).toContainText("1.899,00");
  await expect(row).toBeFocused();
  await page.getByRole("button", { name: "Voltar ao menor preço" }).click();
  await expect(row).toContainText("1.849,00");
  await expect(page.locator("#linha-storage")).toBeVisible();
  await page.reload();
  await expect(row).toContainText("1.849,00");
  await expect(
    graphics.getByText(/Remover preferência|Voltar ao menor/),
  ).toHaveCount(0);
});
test("Bancada interrompe a troca de vendedor com preço igual", async ({
  page,
}) => {
  await restore(page, ["quartz-g8"]);
  await page.goto("/bancada?cenario=troca-vendedor");
  await page
    .locator("#linha-quartz-g8")
    .getByRole("button", { name: /Comprar / })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Parceiro Orbital");
  await dialog.getByText("Confirmar compra simulada").click();
  await expect(dialog).toContainText("O vendedor mudou.");
  await expect(dialog.getByRole("status")).toBeFocused();
  await expect(dialog.getByText(/1\.699,90/)).toHaveCount(2);
  await expect(dialog).toContainText(
    "Vendido por Orbital Hardware. Entregue por Orbital Hardware",
  );
  await expect(dialog.getByText("Confirmar compra simulada")).toHaveCount(0);
  expect(page.context().pages()).toHaveLength(1);
});
test("Bancada reconfere uma peça após falha mesmo com pendência alheia", async ({
  page,
}) => {
  await restore(page, ["gpu-4060", "memory"]);
  await page.goto("/bancada");
  const trigger = page
    .locator("#linha-gpu-4060")
    .getByRole("button", { name: /Comprar / });
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await page.route(api, (route) => route.fulfill({ status: 503 }));
  const confirm = dialog.getByText("Confirmar compra simulada");
  await confirm.click();
  await expect(dialog).toContainText("Não foi possível conferir");
  await page.unroute(api);
  await dialog.getByText("Conferir novamente").click();
  await expect(dialog).toContainText("Oferta conferida");
  const popup = page.waitForEvent("popup");
  await confirm.dblclick();
  const tab = await popup;
  await expect(tab).toHaveURL("/produto/saida-simulada");
  await tab.close();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  expect(page.context().pages()).toHaveLength(1);
});
test("Bancada exige confirmação só da peça em conflito e aceita cancelar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await restore(page, ["cpu-b", "motherboard", "gpu-4060"]);
  await page.goto("/bancada");
  const buy = page
    .locator("#linha-cpu-b")
    .getByRole("button", { name: /Comprar / });
  await expect(buy).toBeEnabled();
  await buy.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Comprar mesmo com conflito")).toBeVisible();
  await expect(dialog).toContainText("AM5");
  await page.keyboard.press("Escape");
  await expect(buy).toBeFocused();
  await page
    .locator("#linha-gpu-4060")
    .getByRole("button", { name: /Comprar / })
    .click();
  await expect(dialog.getByText("Confirmar compra simulada")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});
test("Bancada mantém duas unidades ao escolher as condições atualizadas", async ({
  page,
}) => {
  await restore(page, ["memory"]);
  await page.goto("/bancada?cenario=troca-preco");
  await page
    .getByRole("spinbutton", { name: /Quantidade de Módulo/ })
    .fill("2");
  await page
    .getByRole("button", { name: /Atualizar quantidade de Módulo/ })
    .click();
  await page.getByRole("button", { name: "Confirmar quantidade" }).click();
  await page.keyboard.press("Escape");
  await page
    .locator("#linha-memory")
    .getByRole("button", { name: /Comprar / })
    .click();
  const dialog = page.getByRole("dialog");
  const confirm = dialog.getByText("Confirmar compra simulada");
  await expect(confirm).toHaveAccessibleDescription(/2 un.*560,00.*Conferida/);
  await confirm.click();
  await expect(dialog).toContainText("O preço aumentou");
  await dialog.getByText("Escolher novas condições").click();
  await expect(confirm).toHaveAccessibleDescription(/2 un.*570,00.*Conferida/);
  expect(page.context().pages()).toHaveLength(1);
  const tab = page.waitForEvent("popup");
  await confirm.click();
  await expect(await tab).toHaveURL("/produto/saida-simulada");
});

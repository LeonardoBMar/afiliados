import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { observeAttempts } from "./guided-attempts";
import { compare } from "./guided-comparison";

async function recommend(page: Page, study = false) {
  await page.goto("/modo-guiado");
  for (const name of study
    ? ["Estudar e trabalhar", "Multitarefa"]
    : ["Jogar", "CS2", "Mais FPS"]) {
    await page.getByRole("radio", { name }).press("Space");
  }
  await page
    .getByRole("textbox", { name: "Teto do orçamento em reais" })
    .fill(study ? "4620" : "4420");
  await page.getByRole("button", { name: "Encontrar meu PC" }).click();
  await expect(
    page.getByRole("region", { name: "Configuração recomendada" }),
  ).toBeVisible();
  return page.getByRole("button", { name: "Personalizar meu PC" });
}
function saved(page: Page) {
  return page.evaluate(() =>
    JSON.parse(localStorage.getItem("kurotech:minha-build") ?? "null"),
  );
}

const optionalItems = [
  { kind: "peripheral", modelId: "vector-m2", quantity: 1, mode: "buy" },
  { kind: "accessory", modelId: "arc-hub", quantity: 2, mode: "buy" },
];

async function seedBuild(
  page: Page,
  base = {
    formatVersion: 1,
    editRevision: 4,
    updatedAt: "2026-12-01T00:00:00Z",
    budgetCents: 300000,
    items: [
      { kind: "component", modelId: "video-b", quantity: 1, mode: "reuse" },
    ],
  },
) {
  const initial = { ...base, items: [...base.items, ...optionalItems] };
  await page.evaluate(
    (data) =>
      localStorage.setItem("kurotech:minha-build", JSON.stringify(data)),
    initial,
  );
  await page.reload();
  return initial;
}

async function recommendDesktop(page: Page) {
  await page.goto("/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4750");
  await page.getByRole("button", { name: "Encontrar meu PC" }).click();
  const desktop = page.getByRole("region", { name: "PC montado recomendado" });
  await expect(desktop).toContainText("Atlas G");
  return desktop.getByRole("button", { name: "Personalizar na Bancada" });
}

test("PC montado exige confirmação até com a montagem vazia e devolve o foco ao cancelar", async ({
  page,
}) => {
  const action = await recommendDesktop(page);
  await expect(action).toBeVisible();
  await action.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Atlas G");
  await expect(dialog).toContainText("4.750,00");
  await expect(dialog).toContainText(/peças/i);
  await expect(dialog).toContainText(/subtotal/i);
  await expect(dialog).toContainText("4.459,01");
  await expect(dialog).toContainText("2 pendências");
  await expect(dialog).not.toContainText(/(?:economia|economize).*R\$/i);
  expect(await saved(page)).toBeNull();
  await dialog.getByRole("button", { name: "Cancelar" }).press("Enter");
  await expect(action).toBeFocused();
  expect(await saved(page)).toBeNull();
  await action.dblclick();
  await dialog.getByRole("button", { name: "Confirmar importação" }).click();
  await expect(page).toHaveURL(/\/bancada$/);
  const build = await saved(page);
  expect(build).toMatchObject({
    editRevision: 1,
    origin: { kind: "desktop", id: "atlas-g", revision: 1 },
    budgetCents: 475000,
    items: expect.arrayContaining([
      expect.objectContaining({ modelId: "board-am5", quantity: 1 }),
      expect.objectContaining({ modelId: "flux-d32", quantity: 1 }),
    ]),
  });
  expect(build.items).toHaveLength(8);
  const mixed = await seedBuild(page, { ...build, editRevision: 2 });
  const costs = page.getByRole("region", { name: "Resumo financeiro" });
  await expect(costs).toContainText("4.708,91");
  await expect(costs).toContainText("Preços pendentes · 3");
  const removeStorage = page
    .getByRole("table", { name: "Componentes da montagem" })
    .getByRole("button", { name: /Remover SSD/ });
  await removeStorage.click();
  await expect.poll(async () => (await saved(page)).items).toHaveLength(9);
  await expect(removeStorage).toHaveCount(0);
  await expect(costs).toContainText("4.058,91");
  await page.getByText("Mais opções", { exact: true }).click();
  await expect(page.getByText(/PC montado de origem/)).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Ver Atlas G original/ }),
  ).toHaveAttribute("href", "/produto/atlas-g");
  await page
    .getByRole("button", { name: "Restaurar configuração recomendada" })
    .click();
  await page.getByRole("button", { name: "Confirmar restauração" }).click();
  await expect(removeStorage).toBeVisible();
  await expect.poll(async () => (await saved(page)).items).toEqual(mixed.items);
  await expect(costs).toContainText("4.708,91");
});

test("PC montado preserva periféricos e permite desfazer a substituição da montagem", async ({
  page,
}) => {
  const action = await recommendDesktop(page);
  const initial = await seedBuild(page);
  await action.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Atlas G");
  expect(await saved(page)).toEqual(initial);
  await dialog.getByRole("button", { name: "Substituir configuração" }).click();
  await expect(page).toHaveURL(/\/bancada$/);
  expect((await saved(page)).items).toEqual(
    expect.arrayContaining(optionalItems),
  );
  const costs = page.getByRole("region", { name: "Resumo financeiro" });
  await expect(costs).toContainText(/Periféricos\s*R\$\s*249,90/);
  await expect(costs).toContainText(/Acessórios\s*R\$\s*0,00/);
  await page.getByRole("button", { name: "Desfazer", exact: true }).click();
  await expect
    .poll(() => saved(page))
    .toMatchObject({
      editRevision: 6,
      budgetCents: initial.budgetCents,
      items: initial.items,
    });
  expect(await saved(page)).not.toHaveProperty("origin");
  await expect(costs).toContainText(/Subtotal conhecido\s*R\$\s*249,90/);
  await expect(costs).toContainText("Preços pendentes · 1");
});

for (const study of [false, true]) {
  test(
    `E2E-06 @guided-${study ? "study" : "gaming"} importa perfil, escolhas e origem`,
    { tag: "@smoke" },
    async ({ page }) => {
      const attempts = observeAttempts(page);
      const action = await recommend(page, study);
      expect(await saved(page)).toBeNull();
      await action.press("Enter");
      if (study) {
        const dialog = page.getByRole("dialog", {
          name: "Personalizar meu PC",
        });
        await expect(dialog).toContainText("AM5");
        await expect(dialog).toContainText("AM4");
        expect(await saved(page)).toBeNull();
        await dialog
          .getByRole("button", { name: "Confirmar importação" })
          .press("Enter");
      }
      await expect(page).toHaveURL(/\/bancada$/);
      const build = await saved(page);
      expect(build).toMatchObject({
        editRevision: 1,
        origin: { id: study ? "torre-b" : "torre-a", revision: 1 },
        budgetCents: study ? 462000 : 442000,
        items: expect.arrayContaining([
          expect.objectContaining({
            modelId: "memory",
            quantity: 2,
            offerId: "oferta-memory",
          }),
        ]),
      });
      expect(build.profile).toEqual(
        study
          ? { purpose: "study-work", workload: "multitarefa" }
          : { game: "cs2", resolution: "1080p", priority: "fluidez" },
      );
      await page.goBack();
      await expect(action).toBeEnabled();
      expect(await saved(page)).toEqual(build);
      const swap = page.getByRole("button", {
        name: "Trocar Processador",
        exact: true,
      });
      await swap.click();
      await page.getByRole("button", { name: /Cancelar seleção/ }).click();
      await expect(swap).toBeFocused();
      await expect(
        page.getByRole("region", { name: "Configuração recomendada" }),
      ).toContainText(study ? "Multitarefa" : "CS2");
      expect(attempts[0]).toBeTruthy();
      expect(new Set(attempts).size).toBe(1);
      await page.getByText("Métricas da demonstração", { exact: true }).click();
      const metrics = page.getByRole("region", { name: "Resumo da sessão" });
      await expect(metrics).toContainText("Aberturas da Bancada1");
      await expect(metrics).toContainText("Cancelamentos1");
      await expect(metrics).toContainText("Saídas únicas0");
      if (study) await expect(metrics).not.toContainText("FPS");
      expect(await saved(page)).toEqual(build);
    },
  );
}
test.describe("Toque", () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 812 } });
  test(
    "E2E-08 @guided-replace cancela, confirma e desfaz a importação",
    { tag: "@smoke" },
    async ({ page }) => {
      const action = await recommend(page);
      const initial = await seedBuild(page);
      await action.scrollIntoViewIfNeeded();
      const scroll = await page.evaluate(() => scrollY);
      await action.tap();
      const dialog = page.getByRole("dialog", {
        name: "Personalizar meu PC",
      });
      await expect(dialog).toContainText("Já possuo");
      await expect(dialog).toContainText("teto do PC");
      await expect(dialog).toContainText(/Periféricos.*249,90/);
      await expect(dialog).toContainText("Mais FPS");
      await dialog.getByRole("button", { name: "Cancelar" }).click();
      await expect(action).toBeFocused();
      expect(await page.evaluate(() => scrollY)).toBe(scroll);
      expect(await saved(page)).toEqual(initial);
      await action.tap();
      await dialog
        .getByRole("button", { name: "Substituir configuração" })
        .click();
      await expect(page).toHaveURL(/\/bancada$/);
      expect((await saved(page)).items).toEqual(
        expect.arrayContaining(optionalItems),
      );
      await page.getByRole("button", { name: "Desfazer", exact: true }).click();
      await expect
        .poll(() => saved(page))
        .toMatchObject({
          editRevision: 6,
          budgetCents: 300000,
          items: initial.items,
        });
    },
  );
});

test("Preço alterado exige nova prévia se outra aba editar a montagem", async ({
  page,
  context,
}) => {
  await compare(page, "price-increases-on-exit");
  const action = page.getByRole("button", { name: "Personalizar meu PC" });
  await action.click();
  const dialog = page.getByRole("dialog", { name: "Personalizar meu PC" });
  await expect(dialog).toContainText(/4\.420,00.*4\.430,00/);
  const other = await context.newPage();
  await other.goto("/bancada");
  const data = {
    formatVersion: 1,
    editRevision: 1,
    updatedAt: "2026-12-01T00:00:00Z",
    items: [
      { kind: "component", modelId: "video-b", mode: "reuse", quantity: 1 },
    ],
  };
  await other.evaluate(
    (build) =>
      localStorage.setItem("kurotech:minha-build", JSON.stringify(build)),
    data,
  );
  await dialog.getByRole("button", { name: "Confirmar importação" }).click();
  await expect(page.getByText(/Revise e tente novamente/)).toBeVisible();
  expect(await saved(page)).toEqual(data);
  await action.click();
  await expect(dialog).toContainText("Já possuo");
  await page.keyboard.press("Escape");
  await expect(action).toBeFocused();
});
test("Falha de escrita mantém a recomendação aberta sem indicar sucesso", async ({
  page,
}) => {
  const action = await recommend(page);
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "kurotech:minha-build")
        throw new DOMException("Quota", "QuotaExceededError");
      original.call(this, key, value);
    };
  });
  await action.click();
  await expect(page.getByText(/gravação falhou/)).toBeVisible();
  await expect(page).toHaveURL(/modo-guiado/);
  expect(await saved(page)).toBeNull();
});

test("Sair do Guiado enquanto a gravação aguarda a trava abandona a importação", async ({
  page,
}) => {
  const action = await recommend(page);
  await page.evaluate(
    () =>
      new Promise<void>((ready) => {
        void navigator.locks.request(
          "kurotech:minha-build",
          () =>
            new Promise<void>((resolve) => {
              window.addEventListener("release-import", () => resolve(), {
                once: true,
              });
              ready();
            }),
        );
      }),
  );
  await action.click();
  await expect
    .poll(() =>
      page.evaluate(async () =>
        (await navigator.locks.query()).pending?.some(
          (lock) => lock.name === "kurotech:minha-build",
        ),
      ),
    )
    .toBe(true);
  const navigation = page.getByRole("navigation", {
    name: "Navegação principal",
  });
  await navigation.getByRole("button", { name: "Montar PC" }).click();
  await navigation
    .getByRole("link", { name: "Modo Bancada", exact: true })
    .click();
  await expect(page).toHaveURL(/bancada$/);
  await page.evaluate(() => window.dispatchEvent(new Event("release-import")));
  await page.evaluate(() =>
    navigator.locks.request("kurotech:minha-build", () => undefined),
  );
  expect(await saved(page)).toBeNull();
});

test("Troca no Guiado usa a Torre B, mantém filtros contextuais e retorna à peça", async ({
  page,
}) => {
  const original = {
    formatVersion: 1,
    editRevision: 3,
    updatedAt: "2026-12-01T00:00:00Z",
    items: [{ kind: "component", modelId: "ssd", mode: "buy", quantity: 1 }],
  };
  await page.addInitScript(
    (build) =>
      localStorage.setItem("kurotech:minha-build", JSON.stringify(build)),
    original,
  );
  await recommend(page, true);
  const button = page.getByRole("button", {
    name: "Trocar Processador",
    exact: true,
  });
  await button.scrollIntoViewIfNeeded({ timeout: 5000 });
  const y = await page.evaluate(() => scrollY);
  await button.click();
  await expect(page).toHaveURL(/\/busca\?categoria=cpu&origem=guiado$/);
  const region = page.getByRole("region", { name: "Seleção de peça" });
  await expect(region).toContainText("Processador B");
  await expect(region).toContainText("multitarefa");
  await expect(region).toContainText("4.620,00");
  await expect(
    page.getByRole("article").filter({ hasText: "Processador B" }),
  ).toContainText(/AM5.*AM4/);
  await page.getByText("Em estoque", { exact: false }).first().click();
  await expect(region).toContainText("Processador B");
  await expect(
    page.getByRole("button", { name: "Trocar peça", exact: true }).first(),
  ).toBeEnabled();
  expect(await saved(page)).toEqual(original);
  await page.getByRole("button", { name: /Cancelar seleção/ }).click();
  await expect(button).toBeFocused();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(y);
  expect(await saved(page)).toEqual(original);
});
test("Guiado permite procurar placa dedicada e cooler sem criar montagem", async ({
  page,
}) => {
  await recommend(page);
  await expect(
    page.getByRole("button", { name: "Escolher outro cooler" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Adicionar placa de vídeo dedicada" })
    .click();
  await expect(page).toHaveURL(/categoria=placa-de-video&origem=guiado$/);
  await expect(page.getByText(/Peça atual · Posição livre/)).toBeVisible();
  await page
    .getByRole("article")
    .filter({ hasText: "RTX 4060" })
    .first()
    .getByRole("button", { name: "Adicionar peça" })
    .click();
  await expect(
    page
      .getByRole("dialog", { name: "Confirmar adição?" })
      .getByRole("button", { name: "Confirmar adição" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  expect(await saved(page)).toBeNull();
});

test("Uma referência perdida não ativa o laboratório nem a edição da montagem", async ({
  page,
}) => {
  await recommend(page);
  await page.getByRole("button", { name: "Trocar Memória" }).click();
  await expect(
    page.getByRole("region", { name: "Seleção de peça" }),
  ).toBeVisible();
  await page.evaluate(() => {
    const key = "kurotech.search.selection.v1";
    const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
    saved.guided.token = crypto.randomUUID();
    sessionStorage.setItem(key, JSON.stringify(saved));
  });
  await page.reload();
  await expect(page.getByText(/Recomendação indisponível/)).toBeFocused();
  await expect(page.getByRole("article")).toHaveCount(0);
  await page.getByRole("button", { name: /Cancelar seleção/ }).click();
  await expect(
    page.getByRole("button", { name: "Trocar Memória" }),
  ).toBeFocused();
  expect(await saved(page)).toBeNull();
});

test("Sem Navigation API o cancelamento após filtrar recupera a consulta", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "navigation", { value: undefined }),
  );
  await recommend(page);
  const button = page.getByRole("button", { name: "Trocar Processador" });
  await button.click();
  await expect(
    page.getByRole("region", { name: "Seleção de peça" }),
  ).toContainText("4.420,00");
  await page.getByText("Em estoque", { exact: false }).first().click();
  await expect(page).toHaveURL(/estoque=1/);
  await page.getByRole("button", { name: /Cancelar seleção/ }).click();
  await expect(button).toBeFocused();
});
test("Busca do Guiado sem vínculo conserva filtros públicos", async ({
  page,
}) => {
  await page.goto("/busca?estoque=1&categoria=cpu&origem=guiado");
  await expect(page).toHaveURL(/busca\?estoque=1&categoria=cpu$/);
});

test(
  "E2E-06 @guided-swap a troca específica pede confirmação, abre a linha e permite desfazer",
  { tag: "@smoke" },
  async ({ page }) => {
    const events: unknown[] = [];
    page.on("request", (request) => {
      if (request.url().endsWith("/api/modo-guiado/metricas"))
        events.push(request.postDataJSON().event);
    });
    await recommend(page);
    await page.getByRole("button", { name: "Trocar Processador" }).click();
    const button = page
      .getByRole("article")
      .filter({ hasText: "Ryzen 5 5600" })
      .getByRole("button", { name: /Trocar/ });
    await button.click();
    const dialog = page.getByRole("dialog", { name: "Confirmar troca?" });
    await expect(dialog).toContainText("371,00");
    await expect(dialog).toContainText("4.049,00");
    await expect(dialog).toContainText("Subtotal");
    await expect(dialog).not.toContainText("ganho de FPS");
    await page.keyboard.press("Escape");
    await expect(button).toBeFocused();
    expect(await saved(page)).toBeNull();
    await button.click();
    await dialog.getByRole("button", { name: "Confirmar troca" }).click();
    await expect(page).toHaveURL(/bancada#linha-cpu-5600$/);
    await expect(page.locator("#linha-cpu-5600")).toBeFocused();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: "Configuração importada para a Minha Build." }),
    ).toBeVisible();
    await expect
      .poll(() => events)
      .toEqual([
        expect.objectContaining({ type: "started" }),
        expect.objectContaining({ type: "presented" }),
        { type: "cancelled", attemptId: expect.any(String) },
        {
          type: "customized",
          attemptId: expect.any(String),
          role: "cpu",
          cost: "lower",
        },
      ]);
    expect(await saved(page)).toMatchObject({
      editRevision: 1,
      items: expect.arrayContaining([
        expect.objectContaining({ modelId: "cpu-5600" }),
      ]),
    });
    await page.getByRole("button", { name: "Desfazer", exact: true }).click();
    expect(await saved(page)).toMatchObject({ editRevision: 2, items: [] });
  },
);

test(
  "E2E-08 @guided-stale outra aba invalida a troca incompatível antes de gravar",
  { tag: "@smoke" },
  async ({ page, context }) => {
    await recommend(page);
    await page.getByRole("button", { name: "Trocar Processador" }).click();
    const choose = page
      .getByRole("article")
      .filter({ hasText: "Processador B" })
      .getByRole("button", { name: "Trocar peça" });
    await choose.click();
    const dialog = page.getByRole("dialog", { name: "Confirmar troca?" });
    await expect(dialog).toContainText(/AM5.*AM4/);
    const report = await new AxeBuilder({ page })
      .include("dialog[open]")
      .analyze();
    expect(report.violations).toEqual([]);
    await expect(dialog).toContainText("Não verificado");
    const requirements = dialog.locator("summary");
    const confirm = dialog.getByRole("button", { name: "Confirmar troca" });
    await confirm.focus();
    await page.keyboard.press("Tab");
    await expect(requirements).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(confirm).toBeFocused();
    const other = await context.newPage();
    await other.goto("/bancada");
    const concurrent = {
      formatVersion: 1,
      editRevision: 1,
      updatedAt: "2026-12-01T00:00:00Z",
      items: [
        { kind: "peripheral", modelId: "vector-m2", quantity: 1, mode: "buy" },
      ],
    };
    await other.evaluate(
      (value) =>
        localStorage.setItem("kurotech:minha-build", JSON.stringify(value)),
      concurrent,
    );
    await other.close();
    await dialog.getByRole("button", { name: "Confirmar troca" }).click();
    await expect(
      page.getByText(/montagem ou as condições mudaram/),
    ).toBeVisible();
    expect(await saved(page)).toEqual(concurrent);
    await choose.click();
    await expect(dialog).toContainText("Periféricos mantidos");
    await dialog.getByRole("button", { name: "Confirmar troca" }).click();
    await expect(page.locator("#linha-cpu-b")).toBeFocused();
    const build = await saved(page);
    expect(build).toMatchObject({
      editRevision: 2,
      items: expect.arrayContaining(concurrent.items),
    });
    await page.goBack();
    expect(await saved(page)).toEqual(build);
  },
);

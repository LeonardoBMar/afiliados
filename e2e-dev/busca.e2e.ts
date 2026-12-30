import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("mantém o foco visível após fechar as sugestões em altura reduzida", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 216 });
  await page.goto("/busca");
  const input = page.getByRole("combobox");
  await input.fill("mo");
  await expect(
    page.getByRole("option", { name: /Vector M2 Wireless/ }),
  ).toBeVisible();
  await input.press("ArrowUp");
  const option = page.getByRole("option", { selected: true });
  await expect(option).toBeVisible();
  await expect(input).toHaveAttribute(
    "aria-activedescendant",
    (await option.getAttribute("id")) ?? "",
  );
  const header = await page.locator("header").first().boundingBox();
  const bottom = header!.y + header!.height;
  await expect
    .poll(async () => (await option.boundingBox())!.y)
    .toBeGreaterThanOrEqual(bottom);
  await input.press("Escape");
  await expect
    .poll(async () => (await input.boundingBox())!.y)
    .toBeGreaterThanOrEqual(bottom);
});

test(
  "envio explícito busca o texto mesmo com uma sugestão ativa",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.goto("/busca");
    const input = page.getByRole("combobox");
    await input.fill("gpu");
    await expect(page.getByRole("option").first()).toBeVisible();
    await input.press("ArrowDown");
    await input.press("ArrowDown");
    await page.getByRole("button", { name: "Buscar", exact: true }).click();
    await expect(page).toHaveURL(/\/busca\?q=gpu$/);
    await expect(page.getByRole("article")).toHaveCount(5);
  },
);

for (const game of ["CS2", "Valorant"])
  test(`preenche ${game} sem enviar a tentativa`, async ({ page }) => {
    const requests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/modo-guiado/consulta"))
        requests.push(request.url());
    });
    await page.goto("/busca");
    const field = page.getByRole("combobox");
    await field.fill(game);
    await field.press("Enter");
    await expect(page.getByRole("link", { name: /Atlas G/ })).toBeVisible();
    await page.getByRole("link", { name: /Encontrar meu PC ideal/ }).click();
    await expect(
      page.getByRole("radio", { name: new RegExp(game) }),
    ).toBeChecked();
    await expect(
      page.getByRole("radio", { name: "Mais FPS" }),
    ).not.toBeChecked();
    expect(requests).toHaveLength(0);
  });

test("recupera consulta e sugestões após falha, sem perder o texto", async ({
  page,
}) => {
  await page.goto("/busca?q=ssd&cenario=falha");
  await page.getByRole("link", { name: "Tentar novamente" }).click();
  await expect(page.getByRole("link", { name: /Nova X4/ })).toBeVisible();
  const input = page.getByRole("combobox");
  await page.route(
    "**/api/busca/sugestoes?*",
    (route) => route.fulfill({ status: 503 }),
    { times: 1 },
  );
  await input.fill("gpu");
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(
    page.getByRole("option", { name: /GeForce RTX 4060 Ti/ }),
  ).toBeVisible();
  await expect(input).toHaveValue("gpu");
  await expect(input).toBeFocused();
  await input.press("ArrowDown");
  await expect(input).toHaveAttribute("aria-activedescendant", /-0$/);
  await input.press("Escape");
  await expect(input).toHaveAttribute("aria-expanded", "false");
});

test(
  "preserva a pesquisa da sugestão no histórico do navegador",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.goto("/busca?q=anterior");
    const box = page.getByRole("combobox");
    await box.fill("RTX4060");
    await expect(page.getByRole("option").first()).toBeVisible();
    await box.press("ArrowDown");
    await box.press("Enter");
    await expect(page).toHaveURL(/\/produto\/gpu-4060\?retorno=/);
    await expect(
      page.getByRole("heading", { name: "GeForce RTX 4060", exact: true }),
    ).toBeVisible();
    await page.goBack();
    await expect(box).toHaveValue("RTX4060");
    await expect(
      page.getByRole("link", { name: /GeForce RTX 4060 Ti/ }),
    ).toBeVisible();
    await page.goForward();
    await expect(
      page.getByRole("link", { name: "Voltar à busca" }),
    ).toHaveAttribute("href", "/busca?q=RTX4060#produto-0-gpu-4060");
  },
);

test("mantém a lateral, a busca e a grade de produtos das referências", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/busca");
  const panel = page.getByRole("complementary", { name: "Filtros de busca" });
  await expect(panel).toBeVisible();
  const input = await page.getByRole("combobox").boundingBox();
  const sidebar = await panel.boundingBox();
  expect(sidebar!.x + sidebar!.width).toBeLessThan(input!.x);
  expect(sidebar!.width).toBeGreaterThanOrEqual(260);
  expect(sidebar!.width).toBeLessThanOrEqual(300);
  const cards = page.getByRole("article");
  expect((await cards.nth(2).boundingBox())!.y).toBe(
    (await cards.first().boundingBox())!.y,
  );
  await panel.getByRole("link", { name: /^ASUS\s+1$/ }).click();
  await expect(page.getByRole("combobox")).toHaveValue("");
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(
    page.getByRole("link", { name: "Remover Marca · ASUS" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /tema claro/ }).click();
  await expect(
    page.getByRole("button", { name: /tema claro/ }),
  ).toHaveAttribute("aria-pressed", "true");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("rejeita parâmetros repetidos e evita cache de sugestões", async ({
  request,
}) => {
  const endpoint = "/api/busca/sugestoes?q=ssd";
  expect((await request.get(endpoint + "&q=ram")).status()).toBe(400);
  const result = await request.get(endpoint);
  expect(result.headers()["cache-control"]).toContain("no-store");
  expect(await result.json()).toContainEqual(
    expect.objectContaining({ id: "nova-x4" }),
  );
});

test("a busca mantém o termo ao explorar uma sugestão e voltar pelo teclado", async ({
  page,
}) => {
  await page.goto("/busca");
  await expect(page.getByText("Catálogo simulado")).toBeVisible();
  const box = page.getByRole("combobox", { name: "Buscar produtos ou jogos" });
  await box.fill("mo");
  await expect(
    page.getByRole("option", { name: /Vector M2 Wireless/ }),
  ).toBeVisible();
  await box.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await box.fill("mou");
  await expect(
    page.getByRole("option", { name: /Vector M2 Wireless/ }),
  ).toBeVisible();
  await box.press("ArrowDown");
  await box.press("ArrowDown");
  await box.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Vector M2 Wireless" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Voltar à busca" }).click();
  await expect(box).toHaveValue("mou");
  await page.getByRole("button", { name: "Limpar pesquisa" }).click();
  await expect(box).toHaveValue("");
  await expect(box).toBeFocused();
});

test("remove o teto sem perder o restante da busca e corrige apenas por escolha", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto("/busca?q=mouse+até+200");
  await expect(
    page.getByRole("heading", { name: "Nenhum resultado" }),
  ).toBeVisible();
  await page.getByRole("link", { name: /Remover.*200/ }).click();
  await expect(
    page.getByRole("link", { name: /Vector M2 Wireless/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.goto("/busca?q=ryzem+5600");
  await expect(page.getByRole("combobox")).toHaveValue("ryzem 5600");
  await page.getByRole("link", { name: "Ryzen 5600" }).click();
  await expect(page.getByRole("link", { name: /Ryzen 5 5600/ })).toBeVisible();
});
test("remove a categoria preservando o teto e valida a revisão do detalhe", async ({
  page,
}) => {
  await page.goto("/busca?q=teclado+até+1000");
  await page.getByRole("link", { name: "Remover Teclado" }).click();
  await expect(page.getByRole("combobox")).toHaveValue("até 1000");
  await expect(
    page.getByRole("link", { name: "Até R$ 1.000", exact: true }),
  ).toHaveAttribute("aria-current", "true");
  await page.goto("/busca?q=cs2");
  await page
    .getByRole("link", { name: /PC para montar.*Torre A.*Ver configuração/ })
    .first()
    .click();
  await expect(page).toHaveURL(/item=torre-a&revisao=1/);
  await expect(page.getByRole("heading", { name: /Torre A/ })).toBeVisible();
  await page.goto("/busca?item=torre-a&revisao=2");
  await expect(
    page.getByText("Este item não está mais disponível.").first(),
  ).toBeVisible();
});

test(
  "loja e ordem acompanham o cartão, a prévia, as sugestões e o teto",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/busca?q=RTX4060");
    await page
      .getByRole("region", { name: "Resultados" })
      .getByText("Mais relevantes", { exact: true })
      .click();
    await page.getByRole("link", { name: "Menor preço" }).press("Enter");
    await expect(
      page
        .getByRole("region", { name: "Resultados" })
        .locator("summary")
        .filter({ hasText: "Menor preço" }),
    ).toBeFocused();
    const cards = page.getByRole("article");
    await expect(cards.first()).toContainText("1.849");
    await expect(cards.first()).toContainText("1 outra loja");
    await page
      .getByRole("link", { name: /^Loja B \(simulação\) \d+$/ })
      .click();
    await expect(cards.first()).toContainText("1.875");
    await expect(cards.last()).toContainText("1.899");
    await cards.last().getByRole("link").click();
    await expect(page.getByRole("main")).toContainText("1.899");
    await page.getByRole("link", { name: "Voltar à busca" }).click();
    const field = page.getByRole("combobox");
    await field.fill("RTX 4060");
    await expect(page.getByRole("option").last()).toContainText("1.899");
    await expect(
      page.getByRole("link", { name: "Ver todos os resultados" }),
    ).toHaveAttribute("href", /loja=loja-b/);
    await field.fill("RTX4060 até 1850");
    await field.press("Enter");
    await expect(
      page.getByRole("heading", { name: "Nenhum resultado" }),
    ).toBeVisible();
    await page.getByRole("link", { name: /Remover Loja B/ }).click();
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText("1.849");
  },
);

test("em tela estreita, mostra a pendência e restringe a ofertas elegíveis", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/busca?q=RTX4060&loja=loja-a");
  const cards = page.getByRole("article");
  await expect(cards.last()).toContainText("Preço pendente");
  await expect(cards.last()).not.toContainText("1.875");
  await page.getByRole("button", { name: /Abrir filtros/ }).click();
  await expect(
    page.getByRole("link", { name: /^Loja A \(simulação\) \d+$/ }),
  ).toHaveAttribute("aria-current", "true");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("link", { name: /^Em estoque \d+$/ }).press("Enter");
  await page.getByRole("button", { name: "Ver 1 produto" }).click();
  await expect(cards).toHaveCount(1);
  await page.getByRole("link", { name: "Remover Em estoque" }).click();
  await expect(cards).toHaveCount(2);
  await page.goto("/busca?q=RTX4060&loja=loja-a&precoMax=x");
  await expect(
    page.getByRole("alert").filter({ hasText: "Filtros inválidos" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Remover filtros inválidos" }).click();
  await expect(cards.last()).toContainText("Preço pendente");
  expect(
    (await request.get("/api/busca/sugestoes?q=RTX4060&precoMax=x")).status(),
  ).toBe(400);
});
test("mantém o foco ao restaurar relevância sem resultados", async ({
  page,
}) => {
  await page.goto(
    "/busca?q=RTX4060&loja=loja-b&precoMax=1850&ordem=menor-preco",
  );
  await page
    .getByRole("region", { name: "Resultados" })
    .getByText("Menor preço", { exact: true })
    .click();
  await page.getByRole("link", { name: "Mais relevantes" }).press("Enter");
  await expect(
    page
      .getByRole("region", { name: "Resultados" })
      .locator("summary")
      .filter({ hasText: "Mais relevantes" }),
  ).toBeFocused();
});
test("restaura facetas, teto e página pública sem copiar a montagem", async ({
  page,
}) => {
  await page.goto("/busca?categoria=mouse&precoMax=250&build=privado");
  const cards = page.getByRole("article");
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("Vector M2");
  await cards.first().getByRole("link").click();
  expect(page.url()).not.toContain("privado");
  await page.getByRole("link", { name: "Voltar à busca" }).click();
  await expect(cards).toHaveCount(1);
  await page.goto("/busca?q=rtx+4060");
  await expect(cards).toHaveCount(2);
  await page.goto("/busca");
  await expect(cards).toHaveCount(24);
  await page.getByRole("link", { name: "Próxima página" }).click();
  await expect(page).toHaveURL(/pagina=2/);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "37 resultados encontrados" }),
  ).toBeVisible();
  await expect(cards).toHaveCount(13);
  await cards.first().getByRole("link").click();
  await page.getByRole("link", { name: "Voltar à busca" }).click();
  await expect(page).toHaveURL(/pagina=2/);
  await expect(cards.first().getByRole("link")).toBeFocused();
  await page
    .getByRole("region", { name: "Resultados" })
    .getByText("Mais relevantes", { exact: true })
    .click();
  await page.getByRole("link", { name: "Nome de A a Z" }).click();
  await expect(cards).toHaveCount(24);
  expect(page.url()).not.toContain("pagina=");
});
test("distingue chip da marca e mantém a navegação por teclado", async ({
  page,
}) => {
  await page.goto("/busca?q=rtx+4060&marca=NVIDIA&chip=NVIDIA");
  await page
    .getByRole("link", { name: "Remover Marca · NVIDIA" })
    .press("Enter");
  await expect(
    page.getByRole("link", { name: "Remover Fabricante do chip · NVIDIA" }),
  ).toBeVisible();
  await page.getByRole("link", { name: /^ASUS 1$/ }).press("Enter");
  await expect(
    page.getByRole("heading", { name: "Marca", exact: true }),
  ).toBeFocused();
  await page
    .getByRole("region", { name: "Resultados" })
    .getByText("Mais relevantes", { exact: true })
    .click();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  await expect(
    page
      .getByRole("region", { name: "Resultados" })
      .locator("summary")
      .filter({ hasText: "Mais relevantes" }),
  ).toBeFocused();
});
test("rascunho móvel não altera a URL antes da confirmação", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 590 });
  await page.goto("/busca?q=RTX4060");
  const trigger = page.getByRole("button", { name: /Abrir filtros/ });
  const dialog = page.getByRole("dialog", { name: "Filtros" });
  for (const action of ["cancel", "back", "escape", "apply"]) {
    await trigger.click();
    await dialog.getByRole("link", { name: /^ASUS 1$/ }).click();
    const apply = dialog.getByRole("button", { name: "Ver 1 produto" });
    await expect(apply).toBeEnabled();
    await expect(dialog.getByRole("link", { name: /^ASUS 1$/ })).toBeFocused();
    await expect(page).toHaveURL(/busca\?q=RTX4060$/);
    if (action === "cancel")
      await dialog.getByRole("button", { name: "Cancelar" }).click();
    if (action === "back") await page.goBack();
    if (action === "escape") await page.keyboard.press("Escape");
    if (action === "apply") await apply.click();
    await expect(dialog).not.toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(
      action === "apply" ? 1 : 2,
    );
  }
  await expect(page).toHaveURL(/marca=ASUS/);
  await expect(
    page.getByRole("heading", { name: "1 resultado encontrado" }),
  ).toBeFocused();
});
test("lista retoma o produto e a posição após o detalhe", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/busca");
  const list = page.getByRole("button", { name: "Mostrar lista" });
  await list.click();
  await page.reload();
  await expect(list).toHaveAttribute("aria-pressed", "true");
  const card = page.getByRole("article").nth(12).getByRole("link");
  await card.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const before = (await card.boundingBox())!.y;
  await card.click();
  await page.getByRole("link", { name: "Voltar à busca" }).click();
  await expect(card).toBeFocused();
  await expect
    .poll(async () => Math.abs((await card.boundingBox())!.y - before))
    .toBeLessThan(8);
});
test("sincroniza centavos pelo teclado e bloqueia envio inválido nos filtros móveis", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto("/busca?categoria=mouse");
  await page.getByRole("button", { name: "Abrir filtros" }).click();
  const high = page.getByRole("textbox", { name: "Máximo (R$)" });
  const range = page.getByRole("slider", { name: "Preço máximo" });
  await expect(range).toHaveAttribute("aria-valuetext", "Sem limite");
  await high.fill("0");
  await high.press("Tab");
  await page.keyboard.press("Tab");
  const apply = page.getByRole("button", { name: "Aplicar faixa" });
  await expect(apply).toBeFocused();
  await apply.evaluate((button) => button.scrollIntoView({ block: "start" }));
  await page.keyboard.press("Enter");
  await expect(high).toBeFocused();
  await expect(high).toBeInViewport({ ratio: 1 });
  await expect(high).toHaveAttribute("aria-invalid", "true");
  await expect(
    page.getByRole("button", { name: /Ver \d+ produto/ }),
  ).toBeDisabled();
  await apply.evaluate((button) => button.scrollIntoView({ block: "start" }));
  await page.keyboard.press("Enter");
  await expect(high).toBeInViewport({ ratio: 1 });
  await high.fill("399,98");
  await expect(range).toHaveAttribute("aria-valuetext", /399,98/);
  await range.press("ArrowRight");
  await expect(high).toHaveValue("399,99");
  await high.fill("4.500,50");
  await expect(range).toHaveAttribute(
    "aria-valuetext",
    /4.500,50.*fora da escala/,
  );
  await high.press("Enter");
  await page.getByRole("button", { name: /Ver \d+ produto/ }).click();
  await expect(page).toHaveURL(/precoMax=4500%2C50/);
  await expect(page.locator("#resultados")).toBeFocused();
});
test("valida limites opcionais sem perder lojas, consulta e centavos no GET", async ({
  page,
}) => {
  await page.goto("/busca?q=RTX4060&loja=loja-a&loja=loja-b");
  const low = page.getByRole("textbox", { name: "Mínimo (R$)" });
  const high = page.getByRole("textbox", { name: "Máximo (R$)" });
  await low.fill("-1");
  await high.fill("1.899,001");
  await high.press("Enter");
  await expect(low).toBeFocused();
  await expect(low).toHaveAccessibleDescription(
    /Informe um valor maior que zero/,
  );
  await expect(high).toHaveAccessibleDescription(/Use no máximo duas casas/);
  await low.fill("1.899,01");
  await high.fill("1899");
  await high.press("Enter");
  await expect(high).toBeFocused();
  await expect(high).toHaveAccessibleDescription(
    /máximo deve ser maior ou igual ao mínimo/,
  );
  await low.fill("");
  await high.fill("1.899,00");
  await high.press("Enter");
  await expect(page).toHaveURL(/#filtro-preco$/);
  const params = new URL(page.url()).searchParams;
  expect(params.getAll("loja")).toEqual(["loja-a", "loja-b"]);
  expect(params.get("q")).toBe("RTX4060");
  expect(params.get("precoMax")).toBe("1.899,00");
  await page.reload();
  await expect(high).toHaveValue("1899");
  await expect(low).toHaveValue("");
  await expect(page.getByRole("article").first()).toBeVisible();
});
test("mostra preços da categoria e recupera filtros restritivos", async ({
  page,
}) => {
  await page.goto("/busca?categoria=mouse");
  await expect(page.getByRole("link", { name: "Até R$ 400" })).toBeVisible();
  const range = page.getByRole("slider", { name: "Preço máximo" });
  await range.press("Home");
  await range.press("ArrowRight");
  await page.getByRole("button", { name: "Aplicar faixa" }).click();
  await expect(page.getByText(/filtros atuais/)).toBeVisible();
  await page.getByRole("link", { name: /Remover Máximo/ }).click();
  await expect(page.getByRole("article")).toHaveCount(2);
});
test("pesquisa marcas, recolhe o grupo e preserva a consulta na recuperação", async ({
  page,
}) => {
  await page.goto("/busca");
  await page.getByRole("button", { name: "Ver todas", exact: true }).click();
  const brands = page.getByRole("searchbox", { name: "Pesquisar marcas" });
  await brands.fill("asu");
  await expect(page.getByRole("link", { name: /^ASUS 1$/ })).toBeVisible();
  await page.getByRole("heading", { name: "Marca", exact: true }).click();
  await expect(brands).toBeHidden();
  for (const scenario of ["arquivada", "sem-compatibilidade"]) {
    await page.goto("/busca?q=RTX4060&marca=ASUS&cenario=" + scenario);
    await page.getByRole("link", { name: "Retomar a busca" }).click();
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(page.getByRole("combobox")).toHaveValue("RTX4060");
  }
});
test("recupera falha da prévia e limpa só o rascunho", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.goto("/busca?q=RTX4060&marca=ASUS");
  await page.route(
    "**/api/busca/filtros**",
    (route) => route.fulfill({ status: 503 }),
    { times: 1 },
  );
  await page.getByRole("button", { name: "Abrir filtros" }).click();
  const clear = page.getByRole("link", { name: "Limpar filtros" });
  await clear.click();
  await expect(page.getByText(/Não foi possível atualizar/)).toBeVisible();
  await clear.click();
  await expect(
    page.getByRole("button", { name: "Ver 2 produtos" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Fechar filtros" }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page).toHaveURL(/marca=ASUS/);
});
test("preserva resultados durante atualização e não anuncia atualização no fragmento", async ({
  page,
}) => {
  await page.goto("/busca?q=RTX4060");
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/busca?*marca=ASUS*", async (route) => {
    await wait;
    await route.continue();
  });
  await page.getByRole("link", { name: "ASUS 1", exact: true }).click();
  try {
    await expect(page.getByText("Atualizando resultados…")).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(2);
  } finally {
    release();
  }
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.goto("/busca?q=zzzxyz");
  await page.getByRole("link", { name: "Revisar pesquisa" }).click();
  await expect(page.getByRole("combobox")).toBeFocused();
  await expect(page.getByText("Atualizando resultados…")).toBeHidden();
});

test("filtra o PC montado por uma oferta completa e preserva o preço da seleção", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/busca?categoria=computador");
  const pc = page.getByRole("article").filter({ hasText: "Atlas G" });
  await expect(pc).toHaveCount(1);
  await expect(pc).toContainText(/4\.490,00/);
  await expect(
    page.getByRole("button", { name: "Buscar peça..." }),
  ).toBeEnabled();
  await page.getByText("Mais especificações", { exact: true }).click();
  await expect(page.getByRole("link", { name: /^Wi-Fi 1/ })).toBeVisible();
  await page
    .getByRole("link", { name: /^Montado e configurado 1/ })
    .press("Enter");
  await expect(pc).toContainText(/4\.750,00/);
  await page.reload();
  await expect(pc).toContainText(/4\.750,00/);
  await page.goBack();
  await expect(pc).toContainText(/4\.490,00/);
});

test("troca periférico por acessório e restaura a variante pelo histórico", async ({
  page,
}) => {
  await page.goto("/busca?categoria=mouse&peso=74+g&loja=orbital&precoMax=300");
  const cards = page.getByRole("article");
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText("Vector M2 Com Fio");
  await page.getByRole("link", { name: /^Acessórios \d+$/ }).click();
  await expect(page.locator("#criterios-atualizados")).toBeFocused();
  await expect(page.locator("#criterios-atualizados")).toHaveText(
    "Removemos os filtros incompatíveis com a nova seleção.",
  );
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText("Arc Hub USB");
  const params = new URL(page.url()).searchParams;
  expect(params.get("loja")).toBe("orbital");
  expect(params.get("precoMax")).toBe("300");
  expect(params.has("peso")).toBe(false);
  expect(params.has("categoria")).toBe(false);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Peso", exact: true }),
  ).toHaveCount(0);
  await page.goBack();
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText("Vector M2 Com Fio");
  await page.getByRole("link", { name: "Remover Categoria · Mouse" }).click();
  await expect(page.locator("#criterios-atualizados")).toBeFocused();
  await expect(page.getByRole("link", { name: /Remover Peso/ })).toHaveCount(0);
  await page.getByRole("link", { name: "Limpar filtros", exact: true }).click();
  await expect(page).toHaveURL(/\/busca(#.*)?$/);
});

test("recupera as duas variantes do mouse após limpar uma faixa sem resultados", async ({
  page,
}) => {
  await page.goto("/busca?q=vector&precoMax=1");
  await expect(
    page.getByRole("heading", { name: "Nenhum resultado" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Limpar filtros", exact: true }).click();
  await expect(
    page.locator('article a[href^="/produto/vector-m2?oferta="]'),
  ).toBeVisible();
  await expect(
    page.locator('article a[href^="/produto/vector-m2-wired?oferta="]'),
  ).toBeVisible();
});

test("no celular, voltar após confirmar acessórios restaura o mouse filtrado", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/busca?categoria=mouse&peso=74+g&loja=orbital&precoMax=300");
  const previous = page.url();
  await page.getByRole("button", { name: "Abrir filtros" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("link", { name: /^Acessórios \d+$/ }).click();
  await expect(
    dialog.getByRole("status").filter({
      hasText: "Removemos os filtros incompatíveis com a nova seleção.",
    }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Ver 1 produto" }).click();
  await expect(page.getByRole("article")).toContainText("Arc Hub USB");
  await page.goBack();
  await expect(page).toHaveURL(previous);
  await expect(page.getByRole("article")).toContainText("Vector M2 Com Fio");
});

test("volta ao catálogo geral depois de explorar modalidades de PC", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 850 });
  await page.goto(
    "/busca?categoria=computador&sistema=Windows+11+Home&precoMax=5000&ordem=nome",
  );
  const card = page
    .getByRole("article")
    .getByRole("link", { name: /PC montado.*Atlas G.*Ver PC/ });
  await expect(card).toHaveAttribute("href", "/produto/atlas-g");
  await card.click();
  await page.getByRole("link", { name: "Voltar à busca" }).click();
  await expect(card).toBeFocused();
  await expect(card).toContainText(/4\.750,00/);
  await page
    .getByRole("link", { name: "Remover Categoria · PC montado" })
    .click();
  await expect(page.locator("#criterios-atualizados")).toBeFocused();
  await expect(page).toHaveURL(
    /busca\?precoMax=5000&ordem=nome#criterios-atualizados$/,
  );
  await expect(
    page.getByRole("button", { name: "Buscar peça..." }),
  ).toHaveAttribute("aria-current", "location");
  await expect(page.getByRole("article").nth(1)).toBeVisible();
});

test("atalho da busca abre PCs montados e anuncia o total móvel", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/busca");
  await page.getByRole("combobox").focus();
  const shortcut = page.getByRole("link", {
    name: "PCs montados",
    exact: true,
  });
  await expect(shortcut).toHaveAttribute("href", "/busca?categoria=computador");
  await shortcut.click();
  await expect(
    page.getByRole("heading", { name: "1 resultado encontrado" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Abrir filtros" }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByText("1 resultado encontrado", { exact: true }),
  ).toHaveAttribute("aria-live", "polite");
});

test.describe("aviso antes da hidratação", () => {
  test("mostra o motivo ao remover a categoria e seus filtros exclusivos", async ({
    page,
  }) => {
    await page.route("**/_next/static/**/*.js*", (route) => route.abort());
    await page.goto("/busca?categoria=computador&sistema=Windows+11+Home");
    await page
      .getByRole("link", { name: "Remover Categoria · PC montado" })
      .click();
    await expect(page.locator("#criterios-atualizados")).toBeVisible();
  });
});

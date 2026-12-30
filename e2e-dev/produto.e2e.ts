import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const path = "/produto/gpu-4060";

test(
  "abre e recarrega o modelo diretamente sem estado da Busca",
  { tag: "@smoke" },
  async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.goto(path);
    await expect(page).toHaveTitle("GeForce RTX 4060 | KuroTech BR");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
    await expect(
      page.getByRole("heading", { level: 1, name: "GeForce RTX 4060" }),
    ).toBeVisible();
    await expect(page.getByText("Catálogo simulado")).toBeVisible();
    const offers = page.getByRole("region", { name: "Ofertas" });
    await expect(offers).toContainText(/1\.849,00/);
    await expect(
      page.getByRole("region", { name: "Ficha técnica" }),
    ).toContainText("ASUS");
    const image = page
      .getByRole("button", { name: /Ampliar imagem/ })
      .locator("img");
    await expect
      .poll(() =>
        image.evaluate((node) =>
          node instanceof HTMLImageElement ? node.naturalWidth : 0,
        ),
      )
      .toBeGreaterThan(0);
    await page.reload();
    await expect(offers.getByText("Em estoque", { exact: true })).toBeVisible();
    expect(
      (await new AxeBuilder({ page }).include("main").analyze()).violations,
    ).toEqual([]);
    await expect(page.getByRole("contentinfo")).toBeVisible();
    expect(errors).toEqual([]);
  },
);

test("separa ausência de falha e recupera o mesmo modelo", async ({ page }) => {
  await page.goto("/produto/%20gpu-4060");
  await expect(
    page.getByRole("heading", { name: "Produto não encontrado" }),
  ).toBeVisible();
  await expect(page.getByRole("main")).not.toContainText("GeForce");
  await page.goto("/produto/inexistente");
  await expect(
    page.getByRole("heading", { name: "Produto não encontrado" }),
  ).toBeVisible();
  await expect(
    page.getByRole("main").getByRole("link", { name: "Ir para a busca" }),
  ).toHaveAttribute("href", "/busca");
  await page.goto(path + "?cenario=falha");
  const retry = page.getByRole("link", { name: "Tentar novamente" });
  await retry.focus();
  await retry.press("Enter");
  await expect(page).toHaveURL(new RegExp(path + "$"));
  await expect(page.getByText("Em estoque", { exact: true })).toBeVisible();
});

test("mantém a ficha sem preço para produto sem estoque e sinaliza imagem ausente", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto(path + "?cenario=sem-estoque");
  await expect(
    page.getByRole("heading", { name: "GeForce RTX 4060" }),
  ).toBeVisible();
  await expect(page.getByRole("region", { name: "Ofertas" })).toContainText(
    "Sem oferta disponível",
  );
  await expect(page.getByRole("main")).not.toContainText("R$");
  await page.goto(path + "?cenario=sem-imagem");
  await expect(
    page
      .getByRole("region", { name: "Galeria" })
      .getByText("Imagem indisponível"),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});

test(
  "troca a capacidade pelo catálogo e restaura a variante pelo histórico",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.goto("/produto/storage");
    const two = page.getByRole("link", { name: "2 TB", exact: true });
    await page.getByText("Consultar fontes").press("Enter");
    await two.press("Enter");
    await expect(page).toHaveURL(/\/produto\/storage-2#variante-storage-2$/);
    await expect(page).toHaveTitle(/2 TB/);
    await expect(two).toBeFocused();
    await expect(two).toBeInViewport();
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("button", { name: /Simular compra/ }).first(),
    ).toBeFocused();
    await expect(
      page.getByRole("region", { name: "Ficha técnica" }).locator("details"),
    ).not.toHaveAttribute("open", "");
    await expect(
      page.getByRole("button", { name: /Ampliar imagem/ }).locator("img"),
    ).toHaveAttribute("src", /ssd-2tb-frente/);
    await expect(
      page.getByRole("region", { name: "Ficha técnica" }),
    ).toContainText("2 TB");
    await expect(page.getByRole("region", { name: "Ofertas" })).toContainText(
      "R$",
    );
    await page.reload();
    await expect(
      page.getByRole("link", { name: "2 TB", exact: true }),
    ).toHaveAttribute("aria-current", "page");
    await page.goBack();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("1 TB");
    await page.goForward();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("2 TB");
  },
);

test("amplia a imagem, percorre as miniaturas e devolve foco ao fechar", async ({
  page,
}) => {
  await page.goto("/produto/storage");
  const open = page.getByRole("button", { name: /Ampliar imagem/ });
  await open.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(dialog.getByText("2 de 2")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  await expect(
    page.getByRole("button", { name: "Mostrar imagem 2" }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("não mantém o preço do modelo anterior ao selecionar o kit sem oferta", async ({
  page,
}) => {
  await page.goto("/produto/flux-d16");
  await page.getByRole("link", { name: /Flux D32/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Flux D32",
  );
  await expect(page.getByRole("main")).not.toContainText("R$");
});

test("preserva a última seleção quando a resposta da outra variante atrasa", async ({
  page,
}) => {
  const delayed = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  await page.route("**/produto/storage-2**", async (route) => {
    const response = await route.fetch();
    delayed.resolve();
    await release.promise;
    await route.fulfill({ response });
  });
  await page.goto("/produto/storage");
  const current = page.getByRole("link", { name: "1 TB", exact: true });
  await page.getByRole("link", { name: "2 TB", exact: true }).click();
  await delayed.promise;
  try {
    await current.click();
  } finally {
    release.resolve();
  }
  await page.unrouteAll({ behavior: "wait" });
  await expect(current).toHaveAttribute("aria-current", "page");
  await expect(page).toHaveURL(/\/produto\/storage$/);
  await expect(page).toHaveTitle(/1 TB/);
});

test.describe("Galeria por toque", () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 720 } });
  test("seleciona miniatura e navega na ampliação", async ({ page }) => {
    await page.goto("/produto/storage");
    await page.getByRole("button", { name: "Mostrar imagem 2" }).tap();
    await page.getByRole("button", { name: /Ampliar imagem 2/ }).tap();
    const dialog = page.getByRole("dialog", { name: /^Imagens de .+/ });
    await expect(dialog.getByRole("heading")).toHaveCount(0);
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Imagem anterior" }).tap();
    await expect(dialog.getByText("1 de 2")).toBeVisible();
    await dialog.getByRole("button", { name: "Fechar" }).tap();
    await expect(dialog).not.toBeVisible();
  });
});

test("preserva o cenário sem imagem na troca e remove a ampliação", async ({
  page,
}) => {
  await page.goto("/produto/storage?cenario=sem-imagem");
  await page.getByRole("link", { name: "2 TB", exact: true }).click();
  await expect(page).toHaveTitle(/2 TB/);
  await expect(
    page
      .getByRole("region", { name: "Galeria" })
      .getByText("Imagem indisponível"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Ampliar imagem/ }),
  ).toHaveCount(0);
});

test("devolve o foco à galeria quando a última imagem falha durante a ampliação", async ({
  page,
}) => {
  await page.goto("/produto/storage");
  const trigger = page.getByRole("button", { name: /Ampliar imagem/ });
  const modal = page.getByRole("dialog");
  for (const remaining of [1, 0]) {
    await trigger.click();
    await modal.locator("img").dispatchEvent("error");
    await expect(modal).toBeHidden();
    if (remaining > 0) await expect(trigger).toBeFocused();
  }
  const gallery = page.getByRole("region", { name: "Galeria" });
  await expect(gallery).toContainText("Imagem indisponível");
  await expect(gallery).toBeFocused();
});
test("amplia em altura reduzida sem o cabeçalho cobrir o acionador", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 216 });
  await page.goto("/produto/storage");
  const trigger = page.getByRole("button", { name: /Ampliar imagem/ });
  await trigger.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

test("preserva as setas modificadas para o navegador", async ({ page }) => {
  await page.goto("/produto/storage");
  const open = page.getByRole("button", { name: /Ampliar imagem/ });
  await open.focus();
  for (const selector of [
    open,
    page.getByRole("button", { name: "Mostrar imagem 1" }),
  ]) {
    for (const key of ["ArrowLeft", "ArrowRight"]) {
      expect(
        await selector.evaluate(
          (node, key) =>
            node.dispatchEvent(
              new KeyboardEvent("keydown", {
                key,
                altKey: true,
                cancelable: true,
                bubbles: true,
              }),
            ),
          key,
        ),
      ).toBe(true);
    }
  }
  await expect(open).toHaveAccessibleName(/Ampliar imagem 1/);
});
test("descarta apenas a imagem que falhou e impede ampliar uma galeria indisponível", async ({
  page,
}) => {
  await page.route("**/_next/image**", (route) =>
    route.request().url().includes("ssd-1tb-frente") ||
    route.request().url().includes("graphics.webp")
      ? route.fulfill({ status: 503 })
      : route.continue(),
  );
  await page.goto("/produto/storage");
  const open = page.getByRole("button", { name: /Ampliar imagem/ });
  await expect(open.locator("img")).toHaveAttribute("src", /ssd-1tb-detalhe/);
  await expect(
    page.getByRole("button", { name: /Mostrar imagem/ }),
  ).toHaveCount(0);
  await page.goto("/produto/gpu-4060");
  await expect(page.getByText("Imagem indisponível")).toBeVisible();
  await expect(open).toHaveCount(0);
});

test("mantém a ampliação quando outra miniatura falha depois da abertura", async ({
  page,
}) => {
  await page.goto("/produto/storage");
  await page.getByRole("button", { name: /Ampliar imagem/ }).click();
  const dialog = page.getByRole("dialog", { name: /Imagens de/ });
  await expect(dialog).toBeVisible();
  await page
    .locator('button[aria-label="Mostrar imagem 2"] img')
    .dispatchEvent("error");
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Próxima imagem" }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: /Ampliar imagem/ }),
  ).toBeFocused();
});

test("consulta as fontes por teclado e troca o kit sem manter a ficha anterior", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/produto/flux-d32");
  const sheet = page.getByRole("region", { name: "Ficha técnica" });
  const toggle = sheet.getByText("Consultar fontes");
  await expect(sheet.getByText("2 × 16 GB")).toBeVisible();
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(sheet.getByText(/Ficha simulada de flux-d32/)).toBeVisible();
  const gap = await toggle.evaluate((element) => {
    const style = getComputedStyle(element);
    const bottom =
      element.getBoundingClientRect().bottom +
      parseFloat(style.outlineWidth) +
      parseFloat(style.outlineOffset);
    return (
      (element.parentElement?.querySelector("li")?.getBoundingClientRect()
        .top ?? 0) - bottom
    );
  });
  expect(gap).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  expect(
    (
      await new AxeBuilder({ page })
        .include("section[aria-labelledby=ficha]")
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.getByRole("link", { name: /Flux D16/ }).click();
  await expect(sheet.getByText("1 × 16 GB")).toBeVisible();
  await expect(sheet).not.toContainText("flux-d32");
  await expect(sheet.getByText(/Ficha simulada de flux-d16/)).toBeHidden();
  await toggle.press("Space");
  await expect(sheet.getByText(/Ficha simulada de flux-d16/)).toBeVisible();
});

test("explica a oferta principal sem link externo e preserva a ficha ao vencer", async ({
  page,
}) => {
  const offers = page.getByRole("region", { name: "Ofertas" });
  await page.goto("/produto/quartz-g8");
  await expect(offers).toContainText(
    "Vendido por Parceiro Orbital. Entregue por Orbital Hardware",
  );
  await expect(offers).toContainText("1.699,90");
  await expect(offers).toContainText(/Preço anterior.*1.999,90/);

  const primary = offers.getByRole("group", { name: "Orbital Hardware" });
  await expect(primary).toContainText("Podemos receber comissão");
  const other = offers.getByRole("group", { name: "Pulso Digital" });
  await expect(other).toContainText("Sem link de afiliado");
  await expect(other.locator("time")).toHaveAttribute(
    "datetime",
    "2026-12-13T11:57:00-03:00",
  );
  await expect(primary.locator("time")).toHaveAttribute(
    "datetime",
    "2026-12-13T11:42:00-03:00",
  );
  await expect(offers.locator("a")).toHaveCount(0);
  await expect(
    offers.getByRole("button", { name: /Simular compra/ }),
  ).toHaveCount(2);
  await page.goto(path + "?cenario=beneficios");
  await expect(offers).toContainText("Vendido e entregue por Loja A");
  await expect(offers).toContainText("Sem link de afiliado");
  await expect(offers.getByRole("group", { name: /Loja A/ })).toContainText(
    "Cupom disponível",
  );
  await expect(offers).toContainText("1.849,00");
  await expect(offers).toContainText("Menor preço observado em 30 dias");
  await expect(offers).toContainText("Lojas monitoradas");
  await expect(offers).not.toContainText("90 dias");
  await page.getByRole("link", { name: "GeForce RTX 4060 Ti" }).press("Enter");
  await expect(offers).toContainText("1.875,00");
  await expect(offers).not.toContainText(/Cupom|30 dias|1\.849,00/);
  await page.goto(path + "?cenario=vencida");
  await expect(offers).not.toContainText(/R\$|Cupom|afiliado/);
  await expect(
    page.getByRole("region", { name: "Ficha técnica" }),
  ).toBeVisible();
});

test("compara lojas e remove alternativas ao trocar de variante sem alterar a montagem", async ({
  page,
}) => {
  await page.goto(path);
  const offers = page.getByRole("region", { name: "Ofertas" });
  await expect(offers).toContainText(/1\.849,00.*1\.899,00/);
  await expect(offers).toContainText("Vendido e entregue por Loja B");
  await expect(offers.locator("time")).toHaveCount(2);
  await expect(offers.locator("summary")).toHaveCount(0);
  const saved = await page.evaluate(() => JSON.stringify(localStorage));
  await page.getByRole("link", { name: "GeForce RTX 4060 Ti" }).press("Enter");
  await expect(offers).toContainText("1.875,00");
  await expect(offers).not.toContainText(/Loja A|1\.899,00/);
  await expect(offers.locator("time")).toHaveCount(1);
  await expect(offers.locator("summary")).toHaveCount(0);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(saved);
});

test("expande e recolhe alternativas da plataforma por teclado sem deslocar a principal", async ({
  page,
}) => {
  await page.goto("/produto/quartz-g8?cenario=marketplace");
  const offers = page.getByRole("region", { name: "Ofertas" });
  const toggle = offers.getByText(/Outras ofertas.*Orbital Hardware/);
  const main = offers.getByText(/1\.699,90/);
  const extra = offers.getByText(/1\.709,90/);
  await expect(extra).toBeHidden();
  await expect(offers.getByText(/1\.799,90/)).toBeVisible();
  await toggle.focus();
  const before = await main.boundingBox();
  await toggle.press("Enter");
  await expect(toggle).toBeFocused();
  await expect(extra).toBeVisible();
  await expect(offers.getByText(/Vendido por Orbital Hardware/)).toBeVisible();
  await expect(offers.locator("time:visible")).toHaveCount(3);
  expect(await main.boundingBox()).toEqual(before);
  await toggle.press("Space");
  await expect(toggle).toBeFocused();
  await expect(extra).toBeHidden();
  expect(await main.boundingBox()).toEqual(before);
});

test.describe("Comparação de ofertas", () => {
  test.use({
    hasTouch: true,
    viewport: { width: 320, height: 720 },
    reducedMotion: "reduce",
  });
  test("revela outras ofertas por toque", async ({ page }) => {
    await page.goto("/produto/quartz-g8?cenario=marketplace");
    const offers = page.getByRole("region", { name: "Ofertas" });
    const toggle = offers.getByText(/Outras ofertas.*Orbital Hardware/);
    const extra = offers.getByText(/1\.709,90/);
    await toggle.tap();
    await expect(extra).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320);
    expect(
      (
        await new AxeBuilder({ page })
          .include("section[aria-labelledby=ofertas]")
          .analyze()
      ).violations,
    ).toEqual([]);
    await toggle.tap();
    await expect(extra).toBeHidden();
  });
});

test("PC montado troca condições junto com preço e mantém a montagem indivisível", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/produto/atlas-g");
  const comparison = page.getByRole("group", { name: "Comparar ofertas" });
  const bare = comparison.getByRole("radio", { name: /Montado sem sistema/i });
  await expect(bare).toBeChecked();
  await expect(
    page.getByRole("heading", { name: "Composição do PC" }),
  ).toBeVisible();
  await expect(page.getByText(/Imagem ilustrativa/).first()).toBeVisible();
  await expect(page.getByText(/Requer instalação do sistema/)).toBeVisible();
  const delivery = page.getByRole("heading", { name: /Oferta de/ });
  await expect(delivery).toContainText(/4\.490,00/);
  await expect(
    page.getByText(/Mouse · incluído \(Vector M2 Wireless\)/),
  ).toBeVisible();
  await bare.focus();
  await page.keyboard.press("ArrowDown");
  await expect(
    comparison.getByRole("radio", { name: /Montado e configurado/i }),
  ).toBeChecked();
  await expect(delivery).toContainText(/4\.750,00/);
  await expect(page.getByText(/Mouse · não incluído/)).toBeVisible();
  await expect(page.getByText(/12 meses contra defeitos/)).toBeVisible();
  await page.keyboard.press("ArrowDown");
  const consent = page.getByRole("checkbox", { name: /Estou ciente/ });
  await consent.check();
  await expect(consent).toBeChecked();
  await expect(
    page.getByRole("button", { name: /ir à loja|adicionar à minha build/i }),
  ).toHaveCount(0);
  await expect(delivery).toContainText(/4\.890,00/);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  expect(
    (await new AxeBuilder({ page }).include("main").analyze()).violations,
  ).toEqual([]);
});

test("PC montado mantém a ficha sem estoque e recupera falha antes de trocar a variante", async ({
  page,
}) => {
  const response = await page.goto("/produto/atlas-g?cenario=sem-estoque");
  expect(await response?.text()).toMatch(
    /role="status"[^>]*>Carregando produto/,
  );
  await expect(page.getByText("Sem oferta disponível")).toBeVisible();
  await expect(page.getByText("Composição exata")).toBeVisible();
  await page.goto("/produto/atlas-g?cenario=falha");
  await page.getByRole("link", { name: "Tentar novamente" }).press("Enter");
  await expect(page.getByText(/Sem medição de FPS/)).toBeVisible();
  const variant = page
    .getByRole("navigation", { name: "Variantes" })
    .getByRole("link", { name: "Atlas G Flex" });
  await variant.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Atlas G Flex",
  );
  await expect(variant).toBeFocused();
  await expect(page.getByText("Composição variável")).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: /Comparar com peças|Personalizar na Bancada/,
    }),
  ).toHaveCount(0);
  await expect(page.getByText(/Modelo variável/)).toBeVisible();
  await expect(page.getByRole("radio")).toHaveAccessibleName(/4\.290,00/);
  const sheet = page.getByRole("region", { name: "Composição do PC" });
  await expect(sheet).toContainText("Adequação e desempenho não verificados");
  await expect(sheet).not.toContainText("Sem medição de FPS");
});

test("PC montado interrompe a saída após mudança de composição pelo mesmo preço", async ({
  page,
  context,
}) => {
  await page.goto("/produto/atlas-g?cenario=troca-variante");
  await page.getByRole("button", { name: "Comparar com peças" }).click();
  await expect(
    page.getByText(/Não foi possível conferir esta oferta/),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "PC montado ou peças?" }),
  ).toHaveCount(0);
  const buy = page.getByRole("button", { name: /Simular compra/ });
  const delivery = page.getByRole("heading", { name: /Oferta de/ });
  await expect(delivery).toContainText(/4\.490,00/);
  await expect(buy).toBeEnabled();
  await buy.press("Enter");
  const warning = page.getByRole("main").getByRole("alert");
  await expect(warning).toContainText(/composição/);
  await expect(warning).toBeFocused();
  await expect(buy).toHaveCount(0);
  expect(context.pages()).toHaveLength(1);
  await page.getByRole("link", { name: "Rever ofertas" }).press("Enter");
  await expect(page).toHaveURL(/atual-variante#ofertas/);
  const current = page.getByRole("main");
  await expect(
    current.getByRole("heading", { name: "Ofertas", exact: true }),
  ).toBeFocused();
  await expect(current.getByText(/confira a revisão 2/)).toBeVisible();
  await expect(delivery).toContainText(/4\.490,00/);
  expect(context.pages()).toHaveLength(1);
  const popup = page.waitForEvent("popup");
  await expect(buy).toBeEnabled();
  await buy.press("Enter");
  const tab = await popup;
  await expect(tab).toHaveURL("/produto/saida-simulada");
  await tab.close();
});

test("PC montado repete a conferência após falha de rede sem duplicar saídas", async ({
  page,
  context,
}) => {
  const api = "**/api/produto/reconferencia";
  await page.route(api, (route) => route.abort(), { times: 1 });
  await page.goto("/produto/atlas-g");
  const buy = page.getByRole("button", { name: /Simular compra/ });
  await page.getByRole("radio", { name: /Montagem parcial/ }).check();
  await expect(buy).toBeDisabled();
  await page.getByRole("checkbox", { name: /Estou ciente/ }).check();
  await buy.click();
  await expect(page.getByText(/Não foi possível conferir/)).toBeVisible();
  await page.getByRole("button", { name: /Conferir novamente/ }).click();
  await expect(page.getByText(/Oferta conferida/)).toBeVisible();
  expect(context.pages()).toHaveLength(1);
  const popup = page.waitForEvent("popup");
  const sent = page.waitForRequest(api);
  await buy.dblclick();
  expect((await sent).postDataJSON()).toEqual({
    modelId: "atlas-g",
    offerId: "oferta-atlas-g-loja-b",
    acceptedPartialAssembly: true,
  });
  const tab = await popup;
  await expect(tab).toHaveURL("/produto/saida-simulada");
  expect(context.pages()).toHaveLength(2);
  await tab.close();
});

test("a ficha compara as peças da oferta escolhida sem gravar e importa só após confirmar", async ({
  page,
}) => {
  await page.goto("/produto/atlas-g");
  const saved = () =>
    page.evaluate(() => localStorage.getItem("kurotech:minha-build"));
  const compare = page.getByRole("button", { name: "Comparar com peças" });
  await expect(compare).toBeEnabled();
  await compare.press("Enter");
  const preview = page.getByRole("region", { name: "PC montado ou peças?" });
  await expect(preview).toContainText("4.490,00");
  await expect(preview).toContainText("4.459,01");
  await expect(preview).toContainText("2 pendências");
  await expect(preview).not.toContainText("Diferença no PIX");
  expect(await saved()).toBeNull();
  await page.getByRole("radio", { name: /Montado e configurado/i }).check();
  await expect(preview).toHaveCount(0);
  const customize = page.getByRole("button", {
    name: "Personalizar na Bancada",
  });
  const release = Promise.withResolvers<void>();
  await page.route(
    "**/produto/atlas-g",
    async (route) => {
      await release.promise;
      await route.continue();
    },
    { times: 1 },
  );
  try {
    await customize.press("Enter");
    await expect(page.getByText("Conferindo a configuração…")).toBeVisible();
    await compare.press("Enter");
    await expect(page.getByText("Conferindo preços das peças…")).toBeVisible();
  } finally {
    release.resolve();
  }
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("4.750,00");
  expect(await saved()).toBeNull();
  await page.keyboard.press("Escape");
  await expect(customize).toBeFocused();
  await expect(preview).toContainText("4.750,00");
  expect(await saved()).toBeNull();
  await customize.click();
  await dialog.getByRole("button", { name: "Confirmar importação" }).click();
  await expect(page).toHaveURL(/\/bancada$/);
  const build = JSON.parse((await saved()) ?? "null");
  expect(build.origin).toEqual({ kind: "desktop", id: "atlas-g", revision: 1 });
  expect(build.items).toHaveLength(8);
  expect(build.profile).toBeUndefined();
  expect(build.budgetCents).toBeUndefined();
  const previous = await saved();
  await page.goto("/produto/atlas-g");
  await customize.click();
  await expect(dialog).toContainText("4.490,00");
  await dialog.getByRole("button", { name: "Substituir configuração" }).click();
  await expect(page).toHaveURL(/\/bancada$/);
  expect(await saved()).toBe(previous);
});

test("PC montado preserva uma unidade avulsa do mouse incluído ao converter em peças", async ({
  page,
}) => {
  await page.goto("/produto/vector-m2");
  await page.getByRole("button", { name: "Adicionar à Minha Build" }).click();
  await expect(
    page.getByRole("button", { name: /^Adicionado:/ }),
  ).toBeVisible();
  await page.goto("/produto/atlas-g");
  await expect(
    page.getByText(/Mouse · incluído \(Vector M2 Wireless\)/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Personalizar na Bancada" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("4.490,00");
  await expect(dialog).toContainText(
    /Periféricos mantidos · 1 × Vector M2 Wireless · R\$\s*249,90/,
  );
  await dialog.getByRole("button", { name: "Confirmar importação" }).click();
  await expect(page).toHaveURL(/\/bancada$/);
  const costs = page.getByRole("region", { name: "Resumo financeiro" });
  await expect(costs).toContainText("4.459,01");
  await expect(costs).toContainText("249,90");
  await expect(costs).toContainText("4.708,91");
});

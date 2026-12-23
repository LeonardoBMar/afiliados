import { expect } from "@playwright/test";
import { test } from "./local-commerce";

test(
  "E2E-09 @radar-price /design-system/radar [price-change] · exige nova escolha e substitui as condições exibidas quando a melhor oferta muda",
  { tag: "@smoke" },
  async ({ page, context }) => {
    await page.setViewportSize({ width: 320, height: 232 });
    await page.goto("/design-system/radar?cenario=price-change");
    const card = page.getByRole("article").filter({
      has: page.getByRole("heading", { name: "Quartz G8 Dual 8 GB" }),
    });
    await expect(card.getByText("R$ 1.699,90")).toBeVisible();
    await expect(card.getByText("Queda de preço")).toBeVisible();
    await expect(
      card.getByText("Link de afiliado · Podemos receber comissão.", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      card.getByText(
        "Vendido por Parceiro Orbital. Entregue por Orbital Hardware",
      ),
    ).toBeVisible();
    await expect(card.getByRole("button")).toHaveAccessibleDescription(
      /Parceiro Orbital.*Orbital Hardware.*Brasília.*Link de afiliado.*comissão/,
    );
    await expect(
      card.getByText("Na versão comercial, abre em nova aba."),
    ).toBeVisible();

    const navigation = page.getByRole("navigation", {
      name: "Navegação principal",
    });
    const headerBottom = () =>
      navigation.evaluate((bar) => bar.getBoundingClientRect().bottom);
    const trigger = card.getByRole("button", { name: /Ver oferta/ });
    await trigger.focus();
    // A oferta começa visível, mas perto do cabeçalho. A troca reduz o cartão.
    await trigger.evaluate(
      (button, top) => {
        window.scrollBy({
          top: button.getBoundingClientRect().top - top,
          behavior: "instant",
        });
      },
      (await headerBottom()) + 12,
    );
    await page.keyboard.press("Enter");
    await expect(card.getByRole("status")).toHaveText(
      /As condições da oferta mudaram/,
    );
    await expect(card.getByText("R$ 1.799,90")).toBeVisible();
    await expect(
      card.getByText("Pulso Digital", { exact: true }),
    ).toBeVisible();
    await expect(card.getByRole("button")).toHaveAccessibleDescription(
      /Vendido e entregue por Pulso Digital/,
    );
    await expect(card.getByText(/Parceiro Orbital/)).toHaveCount(0);
    await expect(card.getByText("Queda de preço")).toHaveCount(0);
    await expect(
      card.getByText("Sem link de afiliado.", { exact: true }),
    ).toBeVisible();
    expect(context.pages()).toHaveLength(1);

    const updated = card.getByRole("button", {
      name: /Escolher oferta atualizada/,
    });
    await expect(updated).toBeFocused();
    await expect
      .poll(async () => {
        const focusTop = await updated.evaluate((button) => {
          const style = getComputedStyle(button);
          return (
            button.getBoundingClientRect().top -
            parseFloat(style.outlineOffset) -
            parseFloat(style.outlineWidth)
          );
        });
        return focusTop - (await headerBottom());
      })
      .toBeGreaterThanOrEqual(0);
    await expect(updated).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Enter");
    await expect(card.getByRole("status")).toHaveText(/Demonstração concluída/);
    const confirmed = card.getByRole("button");
    await expect(confirmed).toBeDisabled();
    await expect(confirmed).toBeFocused();
    await expect(confirmed).toHaveCSS("cursor", "not-allowed");
    expect(context.pages()).toHaveLength(1);
  },
);

test("recupera só o Radar e conserva a seleção e o histórico da vitrine", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 480 });
  await page.goto("/design-system/radar?cenario=failure&jogo=valorant");
  const radar = page.getByRole("region", { name: "Radar de Ofertas" });
  await expect(radar.getByRole("status")).toHaveText(
    "Não foi possível carregar as ofertas do Radar.",
  );
  const showcase = page.getByRole("heading", {
    name: "Configurações para Valorant em 1080p",
  });
  await expect(showcase).toBeVisible();
  await radar.getByRole("button", { name: "Tentar novamente" }).press("Enter");
  await expect(radar.getByRole("article")).toHaveCount(4);
  const results = radar.getByRole("group", { name: "Resultados do Radar" });
  await expect(results).toBeFocused();
  await expect
    .poll(async () => (await results.boundingBox())?.y ?? 0)
    .toBeGreaterThan(82);
  await expect(showcase).toBeVisible();
  expect(new URL(page.url()).searchParams.get("jogo")).toBe("valorant");
});

test("distingue Radar vazio, expirado e parcial", async ({ page }) => {
  const radar = page.getByRole("region", { name: "Radar de Ofertas" });
  for (const scenario of ["empty-radar", "expired"]) {
    await page.goto(`/design-system/radar?cenario=${scenario}`);
    await expect(radar.getByRole("status")).toHaveText(
      "Nenhuma oferta válida disponível no momento.",
    );
    await expect(
      radar.getByRole("button", { name: "Tentar novamente" }),
    ).toHaveCount(0);
  }
  await page.goto("/design-system/radar?cenario=partial-radar");
  await expect(radar.getByRole("article").getByRole("heading")).toHaveText([
    "Quartz G8 Dual 8 GB",
    "Nova X4 NVMe 1 TB",
    "Vector M2 Wireless",
  ]);
});

test("serve uma busca de ofertas filtrada na demonstração e mantém o Radar independente dos jogos", async ({
  page,
}) => {
  await page.goto("/");
  const radar = page.getByRole("region", { name: "Radar de Ofertas" });
  const cards = radar.getByRole("article").getByRole("heading");
  await expect(cards).toHaveText([
    "Quartz G8 Dual 8 GB",
    "Nova X4 NVMe 1 TB",
    "Vector M2 Wireless",
    "Axis K75 Mecânico",
  ]);
  await page.getByRole("button", { name: "Valorant" }).click();
  await expect(
    page.getByRole("heading", { name: "Configurações para Valorant em 1080p" }),
  ).toBeVisible();
  await expect(cards).toHaveText([
    "Quartz G8 Dual 8 GB",
    "Nova X4 NVMe 1 TB",
    "Vector M2 Wireless",
    "Axis K75 Mecânico",
  ]);
  await radar.getByRole("link", { name: "Ver todas" }).click();
  await expect(page).toHaveURL("/busca?ofertas=1");
  await expect(
    page.getByRole("region", { name: "Resultados", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("article").nth(5)).toBeVisible();
  const gpu = page
    .getByRole("article")
    .filter({ hasText: "Placa de vídeo B · 6 GB" });
  await expect(gpu).toContainText(/R\$\s*720,00/);
  await expect(
    page.getByRole("heading", { name: "Flux D16 DDR5 16 GB" }),
  ).toBeVisible();
  await page.goBack();
  await expect(cards).toHaveCount(4);
  await expect(
    page.getByRole("button", { name: "Valorant", pressed: true }),
  ).toBeVisible();
});

test("transmite o carregamento e preserva o espaço da ilustração ausente", async ({
  page,
}) => {
  await page.goto("/design-system/radar?cenario=slow-response", {
    waitUntil: "commit",
  });
  const radar = page.getByRole("region", { name: "Radar de Ofertas" });
  await expect(radar.getByText("Carregando ofertas do Radar…")).toBeAttached();
  await expect(radar.getByRole("article")).toHaveCount(4);
  const figure = radar.getByRole("figure").first();
  const withImage = await figure.boundingBox();

  await page.goto("/design-system/radar?cenario=missing-image");
  await expect(radar.getByRole("article")).toHaveCount(4);
  await expect(figure).toHaveAccessibleName("Ilustração de placa de vídeo");
  const withoutImage = await figure.boundingBox();
  expect(withoutImage?.height).toBe(withImage?.height);
});

test("mantém os controles alinhados no desktop e evita rolagem horizontal a 320 px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/");
  const radar = page.getByRole("region", { name: "Radar de Ofertas" });
  const offers = radar.getByRole("button", { name: /Ver oferta/ });
  await expect(offers).toHaveCount(4);
  const positions = await Promise.all(
    (await offers.all()).map((button) => button.boundingBox()),
  );
  expect(new Set(positions.map((box) => box?.y)).size).toBe(1);

  await page.setViewportSize({ width: 320, height: 720 });
  await expect(
    radar.getByRole("heading", { name: "Radar de Ofertas" }),
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320);
});

test("Voltar ao Radar mantém os filtros confirmados da vitrine", async ({
  page,
}) => {
  await page.goto("/?jogo=valorant&prioridade=qualidade&orcamento=4419.99");
  await page.getByRole("link", { name: "Ver todas" }).click();
  await expect(page).toHaveURL("/busca?ofertas=1");
  await page.goBack();
  await expect(page).toHaveURL(
    "/?jogo=valorant&prioridade=qualidade&orcamento=4419.99",
  );
  await expect(
    page.getByRole("button", { name: "Valorant", pressed: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Qualidade de imagem", pressed: true }),
  ).toBeVisible();
  await expect(
    page.getByText(/Teto personalizado de R\$\s4.419,99/),
  ).toBeVisible();
});

test("a busca do Radar mantém o catálogo expirado na ida e na volta", async ({
  page,
}) => {
  await page.goto("/design-system/radar?cenario=expired");
  await page.getByRole("link", { name: "Ver todas" }).click();
  await expect(
    page.getByRole("heading", { name: "Busca de ofertas", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByText("Nenhuma oferta válida disponível no momento."),
  ).toBeVisible();
  await page.getByRole("link", { name: "Voltar ao Radar" }).click();
  await expect(
    page.getByText("Nenhuma oferta válida disponível no momento."),
  ).toBeVisible();
});

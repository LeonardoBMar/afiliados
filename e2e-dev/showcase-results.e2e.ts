import { expect, test } from "@playwright/test";

test("compara torres únicas por peças, medição e total no PIX", async ({
  page,
}) => {
  await page.goto("/");
  const showcase = page.getByRole("region", {
    name: "Qual jogo você quer rodar?",
  });
  const towers = showcase.getByRole("article");
  await expect(towers).toHaveCount(3);
  for (const [index, label] of [
    "Essencial",
    "Equilibrada",
    "Desempenho",
  ].entries()) {
    await expect(
      towers.nth(index).getByText(label, { exact: true }),
    ).toBeVisible();
  }
  const balanced = towers.nth(1);
  for (const label of ["Processador", "Vídeo", "Memória", "Armazenamento"]) {
    await expect(balanced.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(balanced.getByText("Melhor custo-benefício")).toBeVisible();
  await expect(balanced.getByText(/R\$\s4\.620,00/)).toBeVisible();
  await expect(
    balanced.getByText(
      "Total das peças no PIX, sem frete, montagem ou sistema operacional.",
    ),
  ).toBeVisible();
  await expect(balanced.getByText(/140.*FPS/)).toBeVisible();
  await expect(balanced.getByText(/Ajuste baixo/)).toBeVisible();
  await expect(balanced.getByText(/Fonte.*medição simulada/i)).toBeVisible();
});

test("reserva a vitrine durante o carregamento inicial", async ({ page }) => {
  await page.goto("/?vitrineCenario=slow-response", { waitUntil: "commit" });
  await expect(
    page.getByRole("heading", {
      name: "Escolha as peças do seu primeiro PC gamer",
    }),
  ).toBeVisible();
  const loading = page
    .getByRole("status")
    .filter({ hasText: "Carregando vitrine…" });
  await expect(loading).toBeVisible({ timeout: 4000 });
  expect((await loading.boundingBox())?.height).toBeGreaterThan(400);
  await expect(page.getByRole("article")).toHaveCount(3);
  await expect(loading).toBeHidden();
});

test("preserva o recorte 4:3 com e sem a imagem da torre", async ({ page }) => {
  await page.goto("/?vitrineCenario=missing-image");
  const [first, second] = [
    page.getByRole("article").nth(0),
    page.getByRole("article").nth(1),
  ];
  const fallback = first.getByRole("img", {
    name: "Ilustração genérica de uma torre",
  });
  await expect(fallback).toBeVisible();
  const photo = second.getByRole("img", {
    name: "Imagem ilustrativa da torre",
  });
  await photo.scrollIntoViewIfNeeded();
  await expect
    .poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
  const fallbackSize = await fallback.boundingBox();
  const photoSize = await photo.boundingBox();
  expect(fallbackSize && fallbackSize.width / fallbackSize.height).toBeCloseTo(
    4 / 3,
    1,
  );
  expect(photoSize && photoSize.width / photoSize.height).toBeCloseTo(4 / 3, 1);
});

test("recupera falha da vitrine com os mesmos filtros sem recarregar a Home", async ({
  page,
}) => {
  const url =
    "/?vitrineCenario=failure&jogo=valorant&prioridade=qualidade&orcamento=5000";
  await page.goto(url);
  const retry = page.getByRole("button", { name: "Tentar novamente" });
  await expect(retry).toBeVisible();
  await expect(
    page.getByText("Não foi possível carregar as configurações."),
  ).toBeVisible();
  const heading = page.getByRole("heading", {
    name: "Configurações para Valorant em 1080p",
  });
  const previousDocument = await page.evaluate(() => performance.timeOrigin);
  const recovered = page.waitForResponse(
    (response) => response.url().includes("/api/vitrine") && response.ok(),
  );
  await retry.focus();
  await retry.press("Enter");
  const { searchParams } = new URL((await recovered).url());
  expect(searchParams.get("jogo")).toBe("valorant");
  expect(searchParams.get("prioridade")).toBe("qualidade");
  expect(searchParams.get("orcamento")).toBe("5000");
  await expect(page.getByRole("article")).toHaveCount(3);
  await expect(heading).toBeFocused();
  await expect(page).toHaveURL(url);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(
    previousDocument,
  );
});

test("distingue orçamento insuficiente e oferece voltar aos filtros", async ({
  page,
}) => {
  await page.goto("/?orcamento=4419.99");
  await expect(
    page.getByRole("heading", { name: "Orçamento insuficiente" }),
  ).toBeVisible();
  await expect(
    page.getByText(
      /O menor total das peças no PIX é R\$\s4\.420,00\. Faltam R\$\s0,01/,
    ),
  ).toBeVisible();

  await page.getByRole("button", { name: "Ver outros jogos" }).press("Enter");
  await expect(
    page.getByRole("button", { name: "Valorant", pressed: false }),
  ).toBeFocused();
  await expect(page).toHaveURL("/?orcamento=4419.99");

  await page.getByRole("button", { name: "Alterar orçamento" }).press("Enter");
  const input = page.getByRole("textbox", {
    name: "Teto do orçamento em reais",
  });
  await expect(input).toBeFocused();
  await input.fill("4420");
  await input.press("Enter");
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(
    page.getByText("Configuração disponível", { exact: true }),
  ).toBeVisible();
});

test("mantém o foco da recuperação visível abaixo do cabeçalho em tela baixa", async ({
  page,
}) => {
  await page.setViewportSize({ width: 335, height: 340 });
  await page.goto("/?vitrineCenario=failure&jogo=valorant&orcamento=4420");
  const retry = page.getByRole("button", { name: "Tentar novamente" });
  await retry.evaluate((button) => button.scrollIntoView({ block: "center" }));
  await retry.focus();
  await retry.press("Enter");
  await expect(page.getByRole("article")).toHaveCount(1);

  const heading = page.getByRole("heading", {
    name: "Configurações para Valorant em 1080p",
  });
  const header = page.getByRole("banner");
  await expect(heading).toBeFocused();
  await expect(heading).toBeInViewport({ ratio: 1 });
  await expect
    .poll(async () => {
      const [headingBox, headerBox] = await Promise.all([
        heading.boundingBox(),
        header.boundingBox(),
      ]);
      return headingBox && headerBox
        ? headingBox.y - (headerBox.y + headerBox.height)
        : null;
    })
    .toBeGreaterThanOrEqual(0);
});

for (const [scenario, title] of [
  ["empty", "Vitrine em preparação"],
  ["unavailable", "Configurações indisponíveis"],
  ["expired", "Configurações indisponíveis"],
] as const) {
  test(`distingue ${scenario} e preserva o restante da Home`, async ({
    page,
  }) => {
    await page.goto(`/?vitrineCenario=${scenario}&orcamento=3000`);
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(0);
    await expect(page.getByText(/Faltam R\$/)).toHaveCount(0);
    await expect(page.getByText(/Total das peças no PIX/)).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "CS2", pressed: true }),
    ).toBeVisible();
  });
}

test("preserva a configuração única e deduplica o par de destaques", async ({
  page,
}) => {
  await page.goto("/?vitrineCenario=single-build");
  const towers = page.getByRole("article");
  await expect(towers).toHaveCount(1);
  await expect(
    towers.first().getByText("Configuração disponível", { exact: true }),
  ).toBeVisible();
  await expect(towers.first().getByText(/FPS/)).toHaveCount(0);

  await page.goto("/?vitrineCenario=two-builds");
  await expect(towers).toHaveCount(2);
  await expect(
    towers.first().getByText("Equilibrada", { exact: true }),
  ).toBeVisible();
  await expect(
    towers.last().getByText("Desempenho", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Essencial", { exact: true })).toHaveCount(0);
});

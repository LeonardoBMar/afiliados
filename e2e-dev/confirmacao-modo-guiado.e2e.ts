import { expect, test, type Page } from "@playwright/test";

function formControls(page: Page) {
  const cs2 = page.getByRole("radio", { name: "CS2 — Counter-Strike 2" });
  const valorant = page.getByRole("radio", { name: "Valorant" });
  const ceiling = page.getByRole("textbox", {
    name: "Teto do orçamento em reais",
  });
  const fluidez = page.getByRole("radio", { name: "Mais FPS" });
  const qualidade = page.getByRole("radio", { name: "Melhor imagem" });
  return { cs2, valorant, ceiling, fluidez, qualidade };
}

test("E05 corrige os erros na ordem do formulário e confirma sem perder as respostas", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/modo-guiado");
  await page.getByRole("radio", { name: "Jogar" }).press("Space");
  const submit = page.getByRole("button", { name: "Encontrar meu PC" });
  const { cs2, valorant, ceiling, fluidez, qualidade } = formControls(page);
  const result = page.getByRole("region", {
    name: "Sua configuração começa aqui",
  });
  const requests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/_next/")) return;
    if (
      request.isNavigationRequest() ||
      request.method() === "POST" ||
      ["fetch", "xhr"].includes(request.resourceType())
    ) {
      requests.push(request.url());
    }
  });

  await ceiling.fill("4419,");
  await submit.click();
  await expect(cs2).toBeFocused();
  await expect(cs2).toHaveAccessibleDescription("Escolha o jogo principal.");

  const gameCard = await cs2.locator("..").boundingBox();
  const navigation = await page
    .getByRole("navigation", { name: "Navegação principal" })
    .boundingBox();
  if (!gameCard || !navigation)
    throw new Error("A opção de jogo ou a navegação não está visível");
  expect(gameCard.y).toBeGreaterThanOrEqual(navigation.y + navigation.height);
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");
  await expect(valorant).toBeChecked();
  await expect(cs2).not.toBeChecked();

  await submit.press("Enter");
  await expect(ceiling).toBeFocused();
  await expect(ceiling).toHaveAccessibleDescription(
    "Use um valor em reais, como 4.500,50.",
  );
  await expect(ceiling).toHaveValue("4419,");
  await page.keyboard.press("End");
  await page.keyboard.type("99");
  await expect(ceiling).not.toHaveAttribute("aria-invalid", "true");

  await page.keyboard.press("Enter");
  await expect(fluidez).toBeFocused();
  await expect(fluidez).toHaveAccessibleDescription(
    /Escolha sua prioridade em 1080p\./,
  );
  await page.keyboard.press("Space");
  await expect(fluidez).toBeChecked();
  await page.keyboard.press("ArrowRight");
  await expect(qualidade).toBeFocused();
  await expect(qualidade).toBeChecked();
  await expect(fluidez).not.toBeChecked();

  await page.keyboard.press("Tab");
  await expect(
    page.getByText("Está em dúvida?", { exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByText(/se prefere partidas competitivas/),
  ).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/se prefere partidas competitivas/)).toBeHidden();
  await expect(qualidade).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio", { name: "Comparar" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(submit).toBeFocused();
  await expect(page.getByText("Respostas confirmadas.")).toBeHidden();
  await expect(result).toBeVisible();
  expect(requests).toEqual([]);

  await page.keyboard.press("Enter");
  await expect(page.getByText("Respostas confirmadas.")).toBeVisible();
  await expect(ceiling).toHaveValue("4.419,99");
  await expect(valorant).toBeChecked();
  await expect(qualidade).toBeChecked();
});

test("preenche somente respostas únicas da URL e permite revisá-las antes de confirmar", async ({
  page,
}) => {
  await page.goto(
    "/modo-guiado?jogo=cs2&jogo=valorant&prioridade=qualidade&orcamento=4500.5",
  );
  const { cs2, valorant, ceiling, fluidez, qualidade } = formControls(page);

  await expect(cs2).not.toBeChecked();
  await expect(valorant).not.toBeChecked();
  await expect(qualidade).toBeChecked();
  await expect(ceiling).toHaveValue("4.500,50");

  await valorant.press("Space");
  await fluidez.press("Space");
  await expect(qualidade).not.toBeChecked();
  await expect(ceiling).toHaveValue("4.500,50");
  await ceiling.fill("4600,01");
  await expect(page.getByText("Respostas confirmadas.")).toBeHidden();
  await expect(page).toHaveURL(/orcamento=4500\.5$/);

  await ceiling.press("Enter");
  await expect(page.getByText("Respostas confirmadas.")).toBeVisible();
  await expect(valorant).toBeChecked();
  await expect(fluidez).toBeChecked();
  await expect(
    page.getByRole("heading", { name: "Configuração recomendada" }),
  ).toBeFocused();
  await expect(ceiling).toHaveValue("4.600,01");
});

test("E05 corrige um teto inválido com um único clique no atalho", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/modo-guiado");
  await page.getByRole("radio", { name: "Jogar" }).press("Space");
  const ceiling = page.getByRole("textbox", {
    name: "Teto do orçamento em reais",
  });
  await ceiling.fill("4.500,888");
  await page.getByRole("button", { name: "R$ 4 mil" }).click();
  await expect(ceiling).toHaveValue("4.000,00");
  await expect(page.getByText("Respostas confirmadas.")).toBeHidden();
});

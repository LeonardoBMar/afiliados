import { expect, test, type Page } from "@playwright/test";

async function expectResultVisible(page: Page, title: string) {
  const panel = page.getByRole("region", { name: title });
  const heading = panel.getByRole("heading", { name: title });
  const editButton = panel.getByRole("button", { name: "Editar respostas" });
  await expect(heading).toBeFocused();
  const navigation = page.getByRole("navigation", {
    name: "Navegação principal",
  });
  await expect
    .poll(async () => {
      const bar = await navigation.boundingBox();
      const edit = await editButton.boundingBox();
      return !!bar && !!edit && edit.y >= bar.y + bar.height;
    })
    .toBe(true);
  await expect(editButton).toBeInViewport({ ratio: 1 });
  await expect(heading).toBeInViewport({ ratio: 1 });
}

test("só consulta após confirmar e foca a única configuração recomendada", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  const release = Promise.withResolvers<void>();
  let submissions = 0;
  await page.route("**/api/modo-guiado/consulta", async (route) => {
    if (route.request().method() === "POST") {
      submissions++;
      await release.promise;
    }
    await route.continue();
  });

  await page.goto("/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=5000");
  await page.reload();
  const submit = page.getByRole("button", { name: "Encontrar meu PC" });
  await expect(page.getByRole("textbox")).toHaveValue("5.000,00");
  expect(submissions).toBe(0);

  try {
    await submit.dblclick();
    await expect(
      page.getByRole("button", { name: "Procurando configuração…" }),
    ).toBeVisible();
    await expect.poll(() => submissions).toBe(1);
  } finally {
    release.resolve();
  }

  await expectResultVisible(page, "PC montado recomendado");
  await expect(page.getByText("Atlas G", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Ver peças separadas" })
    .press("Enter");
  await expectResultVisible(page, "Configuração recomendada");
  await expect(page.getByText(/^Torre .+ \(simulação\)$/)).toHaveText(
    "Torre B (simulação)",
  );
  await expect(
    page
      .getByRole("region", { name: "Configuração recomendada" })
      .getByText(/Revisão 1\b/),
  ).toBeVisible();
  await expect(
    page.getByText("CS2 · Mais FPS · 1080p", { exact: true }),
  ).toBeVisible();
  expect(submissions).toBe(1);
  expect(errors).toEqual([]);
});

test(
  "E2E-01 @budget-limit /modo-guiado [single-build] · o teto inclusivo muda o resultado por um centavo e o foco acompanha a atualização",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(
      "/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4420&guiadoCenario=single-build",
    );
    const budget = page.getByRole("textbox", {
      name: "Teto do orçamento em reais",
    });
    await budget.press("Enter");
    const heading = page.getByRole("heading", {
      name: "Configuração recomendada",
    });
    await expectResultVisible(page, "Configuração recomendada");
    await expect(
      page.getByText("Torre A (simulação)", { exact: true }),
    ).toBeVisible();
    await page.reload();
    await expect(budget).toHaveValue("4.420,00");
    await expect(heading).toBeVisible();
    await expect(page.getByText("Total igual ao seu teto")).toBeVisible();
    await page.getByRole("button", { name: "Editar respostas" }).click();
    await expect(
      page.getByRole("radio", { name: "CS2 — Counter-Strike 2" }),
    ).toBeFocused();
    await budget.fill("4419,99");
    await page.getByRole("button", { name: "Atualizar recomendação" }).click();
    await expectResultVisible(page, "Orçamento insuficiente");
    await expect(heading).toHaveCount(0);
    await expect(
      page.getByText("Torre A (simulação)", { exact: true }),
    ).toHaveCount(0);
    await page.reload();
    await expect(budget).toHaveValue("4.419,99");
    const panel = page.getByRole("region", { name: "Orçamento insuficiente" });
    await expect(panel).toContainText(/R\$\s*4\.420,00/);
    await expect(panel).toContainText(/Falta R\$\s*0,01/);
  },
);

test("a escolha explícita conserva a tentativa e exige aceitar a alternativa", async ({
  page,
}) => {
  await page.goto(
    "/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4620&modalidade=montado",
  );
  await expect(page.getByRole("radio", { name: "PC montado" })).toBeChecked();
  await page
    .getByRole("checkbox", { name: "Exigir PC pronto para usar" })
    .check();
  await page.getByRole("button", { name: "Encontrar meu PC" }).click();
  await expect(
    page
      .getByRole("region", { name: "Consulta de PC montado" })
      .getByText(/PC montado acima do teto/),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Configuração recomendada" }),
  ).toHaveCount(0);
  await expect(page).toHaveURL(/pronto=1/);
  await page
    .getByRole("button", { name: "Ver peças separadas" })
    .press("Enter");
  await expect(
    page.getByRole("heading", { name: "Configuração recomendada" }),
  ).toBeFocused();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Configuração recomendada" }),
  ).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: "Exigir PC pronto para usar" }),
  ).toBeChecked();
});

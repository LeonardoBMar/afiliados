import { expect, test } from "@playwright/test";

const scenario =
  "/modo-guiado?guiadoCenario=evidencias&jogo=cs2&prioridade=fluidez&orcamento=";

test("consulta a medição individual e a função da peça pelo teclado", async ({
  page,
}) => {
  await page.goto(scenario + "5000");
  await page.getByRole("textbox").press("Enter");
  const result = page.getByRole("region", { name: "Configuração recomendada" });
  await expect(
    result.getByRole("heading", { name: "Por que esta torre?" }),
  ).toBeVisible();
  await expect(result.getByText(/140 FPS médios/i)).toBeVisible();
  const sources = result.getByText("Ver critérios e fontes", { exact: true });
  await expect(
    result.getByRole("heading", { name: "Configuração recomendada" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(sources).toBeFocused();
  await expect(result.getByText("Fonte da medição simulada")).toBeHidden();
  await page.keyboard.press("Enter");
  await expect(result.getByText("Fonte da medição simulada")).toBeVisible();
  await expect(result.getByText(/Média simulada dos quadros/)).toBeVisible();
  await expect(result.getByText("12/12/2026")).toBeVisible();
  await expect(result.getByText("Fonte da avaliação simulada")).toBeVisible();
  await expect(result.getByRole("link")).toHaveCount(0);
  await page.keyboard.press("Space");
  await expect(result.getByText("Fonte da medição simulada")).toBeHidden();
  await page.keyboard.press("Tab");
  const cpu = result
    .getByRole("list", { name: "Peças da torre" })
    .getByRole("listitem")
    .first();
  await expect(cpu.getByText("Para que serve?", { exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(cpu.getByText(/instruções/i)).toBeVisible();
  await expect(cpu.getByText(/Retira calor/i)).toBeVisible();
});

test.describe("consulta no celular", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 720 } });

  test("mantém a justificativa sem inferir FPS médio e revela detalhes por toque", async ({
    page,
  }) => {
    await page.goto(scenario + "4420");
    await page.getByRole("button", { name: "Encontrar meu PC" }).tap();
    const result = page.getByRole("region", {
      name: "Configuração recomendada",
    });
    await expect(
      result.getByText(
        "Ainda não temos uma medição comparável de FPS para esta configuração.",
      ),
    ).toBeVisible();
    await expect(result).toContainText(/No CS2 em 1080p/);
    await result.getByText("Ver critérios e fontes", { exact: true }).tap();
    await expect(result.getByText("Fonte da avaliação simulada")).toBeVisible();
    await expect(result.getByText("Fonte da medição simulada")).toHaveCount(0);
    await expect(result).not.toContainText(/\d+\s*FPS/i);
    await expect(result.getByRole("link")).toHaveCount(0);
    const parts = result
      .getByRole("list", { name: "Peças da torre" })
      .getByRole("listitem");
    await expect(parts).toHaveCount(6);
    const functions = [
      /instruções do jogo/i,
      /conecta as peças/i,
      /dados que o jogo/i,
      /guarda o sistema/i,
      /energia da tomada/i,
      /protege as peças/i,
    ];
    for (const [index, explanation] of functions.entries()) {
      const part = parts.nth(index);
      const control = part.getByText("Para que serve?", { exact: true });
      await expect(part.getByText(explanation)).toBeHidden();
      await control.tap();
      await expect(part.getByText(explanation)).toBeVisible();
      if (index === 0) {
        await expect(part.getByText(/Gera os quadros/i)).toBeVisible();
        await expect(part.getByText(/Retira calor/i)).toBeVisible();
      }
      await control.tap();
      await expect(part.getByText(explanation)).toBeHidden();
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
});

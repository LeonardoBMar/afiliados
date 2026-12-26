import { expect, test } from "@playwright/test";

test("E04 preserva centavos no foco e ajusta o teto no passo seguinte em cada direção", async ({
  page,
}) => {
  await page.goto("/modo-guiado");
  await page.getByRole("radio", { name: "Jogar" }).press("Space");
  const field = page.getByRole("textbox", {
    name: "Teto do orçamento em reais",
  });
  const slider = page.getByRole("slider", {
    name: "Barra de ajuste do orçamento",
  });
  const initialResult = page.getByRole("region", {
    name: "Sua configuração começa aqui",
  });

  await expect(field).toHaveValue("");
  await slider.focus();
  await expect(field).toHaveValue("");
  await expect(slider).toHaveAttribute("aria-valuetext", "Sem ajuste");

  await page
    .getByRole("radio", { name: "CS2 — Counter-Strike 2" })
    .press("Space");
  await field.fill("4419,99");
  await page.keyboard.press("Tab");
  await expect(slider).toBeFocused();
  await expect(field).toHaveValue("4.419,99");
  await expect(slider).toHaveAttribute("aria-valuetext", /^R\$\s4\.419,99$/);

  const valorant = page.getByRole("radio", { name: "Valorant" });
  await valorant.press("Space");
  await expect(field).toHaveValue("4.419,99");
  await slider.press("ArrowRight");
  await expect(valorant).toBeChecked();
  await expect(field).toHaveValue("4.500,00");
  await expect(slider).toHaveAttribute("aria-valuetext", /^R\$\s4\.500,00$/);
  await field.fill("4.419,99");
  await slider.press("ArrowLeft");
  await expect(field).toHaveValue("4.400,00");

  await slider.press("Home");
  await expect(field).toHaveValue("2.500,00");
  for (let reais = 2600; reais <= 12000; reais += 100) {
    await page.keyboard.press("ArrowRight");
    await expect(field).toHaveValue(
      reais.toLocaleString("pt-BR", { minimumFractionDigits: 2 }),
    );
  }
  await slider.press("ArrowRight");
  await expect(field).toHaveValue("12.000,00");
  await slider.press("Home");
  await slider.press("End");
  await expect(field).toHaveValue("12.000,00");

  await field.fill("");
  await slider.click({ position: { x: 2, y: 22 } });
  await expect(field).toHaveValue("2.500,00");

  await expect(page).toHaveURL(/\/modo-guiado$/);
  await expect(initialResult).toBeVisible();
});

test.describe("Barra de ajuste no celular", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });

  test("E04 permite tocar nos dois extremos a partir da barra neutra", async ({
    page,
  }) => {
    await page.goto("/modo-guiado");
    await page.getByRole("radio", { name: "Jogar" }).press("Space");
    const field = page.getByRole("textbox", {
      name: "Teto do orçamento em reais",
    });
    const slider = page.getByRole("slider");
    await slider.scrollIntoViewIfNeeded();
    const bounds = await slider.boundingBox();
    if (!bounds) throw new Error("Barra de ajuste fora da área visível");
    const y = bounds.height / 2;

    await slider.tap({ position: { x: 2, y } });
    await expect(field).toHaveValue("2.500,00");

    await field.fill("");
    await slider.tap({ position: { x: bounds.width - 2, y } });
    await expect(field).toHaveValue("12.000,00");
  });
});

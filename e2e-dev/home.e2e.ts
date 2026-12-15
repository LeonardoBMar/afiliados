import { expect, test, type Page } from "@playwright/test";

async function openHomeSearch(page: Page) {
  await page.goto("/design-system#home");
  const demo = page.getByRole("region", { name: "Home" });
  const field = demo.getByRole("searchbox", { name: "Buscar peças e jogos" });
  return { demo, field };
}

test("a demonstração da Home recebe um termo de busca pelo teclado", async ({
  page,
}) => {
  const { demo, field } = await openHomeSearch(page);
  await expect(demo.getByText("Demonstração da Home")).toBeVisible();
  await field.focus();
  await expect(field).toBeFocused();
  await expect(field).toHaveCSS("outline-style", "solid");
  await field.fill("RTX 4060");
  await page.keyboard.press("Enter");
  await expect(demo.getByRole("status")).toHaveText(
    "Busca simulada por “RTX 4060”.",
  );
  await expect(page).toHaveURL("/design-system#home");
});

test("os cards da Home empilham no celular e levam a cada modo pelo teclado", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/design-system#home");

  const demo = page.getByRole("region", { name: "Home" });
  const guided = demo.getByRole("link", { name: /Modo Guiado.*Começar agora/ });
  const bench = demo.getByRole("link", { name: /Modo Bancada.*Abrir bancada/ });

  await expect(guided).toBeVisible();
  await expect(bench).toBeVisible();
  const first = await guided.boundingBox();
  const second = await bench.boundingBox();
  expect(first?.width).toBe(second?.width);
  expect(second?.y).toBeGreaterThan(first?.y ?? 0);

  await guided.focus();
  await expect(guided).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Tab");
  await expect(bench).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/design-system#demo-modo-bancada");
  await expect(
    page.getByRole("heading", { name: "Modo Bancada", exact: true }),
  ).toBeFocused();

  await page.goBack();
  await expect(page).toHaveURL("/design-system#home");
  await guided.getByText(/receber uma recomendação de torre/).click();
  await expect(page).toHaveURL("/design-system#demo-modo-guiado");
  await expect(
    page.getByRole("heading", { name: "Modo Guiado", exact: true }),
  ).toBeFocused();
});

test("a demonstração da busca pede um termo quando recebe só espaços", async ({
  page,
}) => {
  const { demo, field } = await openHomeSearch(page);
  const status = demo.getByRole("status");
  await field.fill("   ");
  await field.press("Enter");

  await expect(field).toBeFocused();
  await expect(field).toHaveJSProperty(
    "validationMessage",
    "Digite um termo para buscar.",
  );
  await expect(status).toBeEmpty();

  await field.fill("RTX 4060");
  await field.press("Enter");
  await expect(field).toHaveJSProperty("validationMessage", "");
  await expect(status).toHaveText("Busca simulada por “RTX 4060”.");
});

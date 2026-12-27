import { expect, test, type Page } from "@playwright/test";

function gameOptions(page: Page) {
  const games = page.getByRole("group", {
    name: "1. Qual é o seu jogo principal?",
  });
  const cs2 = games.getByRole("radio", { name: "CS2 — Counter-Strike 2" });
  const valorant = games.getByRole("radio", { name: "Valorant" });

  return { games, cs2, valorant };
}

test("escolhe um único jogo pela capa, pelo nome e pelo teclado", async ({
  page,
}) => {
  await page.goto("/modo-guiado");
  await page.getByRole("link", { name: "Ir para o conteúdo" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  const initialUrl = page.url();
  const applicationRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/_next/")) return;
    if (
      request.isNavigationRequest() ||
      request.method() === "POST" ||
      ["fetch", "xhr"].includes(request.resourceType())
    ) {
      applicationRequests.push(request.url());
    }
  });

  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio", { name: "Jogar" })).toBeFocused();
  await page.keyboard.press("Space");
  const { games, cs2, valorant } = gameOptions(page);

  await expect(games.getByRole("radio")).toHaveCount(2);
  await expect(cs2).not.toBeChecked();
  await expect(valorant).not.toBeChecked();

  await page.keyboard.press("Tab");
  await expect(cs2).toBeFocused();
  await page.keyboard.press("Space");
  await expect(cs2).toBeChecked();
  await page.keyboard.press("ArrowRight");
  await expect(valorant).toBeFocused();
  await expect(valorant).toBeChecked();
  await expect(cs2).not.toBeChecked();

  await games.getByText("Valorant", { exact: true }).click();
  await expect(valorant).toBeChecked();
  await games.locator('img[src*="cs2"]').click();
  await expect(cs2).toBeChecked();
  await expect(valorant).not.toBeChecked();
  await expect(page).toHaveURL(initialUrl);
  await expect(
    page.getByRole("region", { name: "Sua configuração começa aqui" }),
  ).toBeVisible();
  expect(applicationRequests).toEqual([]);
});

test.describe("seleção em tela estreita", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 720 } });

  test("mantém as capas e a interação por toque quando uma imagem falha", async ({
    page,
  }) => {
    await page.goto("/modo-guiado");
    await page.getByRole("radio", { name: "Jogar" }).press("Space");

    const { games, cs2, valorant } = gameOptions(page);
    const cards = games.locator("label");
    const cs2Cover = games.locator('img[src*="cs2"]');
    const valorantCover = games.locator('img[src*="valorant"]');

    for (const cover of [cs2Cover, valorantCover]) {
      await expect(cover).toHaveJSProperty("complete", true);
      await expect(cover).not.toHaveJSProperty("naturalWidth", 0);
      const bounds = await cover.boundingBox();
      expect((bounds?.width ?? 0) / (bounds?.height ?? 1)).toBeCloseTo(16 / 9);
      const radius = await cover.evaluate((image) => {
        const width = image.getBoundingClientRect().width;
        for (
          let node: Element | null = image;
          node;
          node = node.parentElement
        ) {
          if (node.getBoundingClientRect().width !== width) break;
          const style = getComputedStyle(node);
          if (node === image || ["hidden", "clip"].includes(style.overflow)) {
            if (style.borderRadius !== "0px") return style.borderRadius;
          }
        }
        return "0px";
      });
      expect(radius).toBe("12px");
    }

    const first = await cards.first().boundingBox();
    const second = await cards.last().boundingBox();
    if (!first || !second) throw new Error("Opções de jogo invisíveis");
    expect(second.y).toBe(first.y);
    expect(second.x - first.x - first.width).toBeCloseTo(12);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320);

    await valorantCover.tap();
    await expect(valorant).toBeChecked();

    await page.route("**/_next/image?**cs2**", (route) => route.abort());
    await page.reload();
    await page.getByRole("radio", { name: "Jogar" }).press("Space");
    await expect(cards.first().locator("svg.lucide-gamepad-2")).toBeVisible();
    await expect(games.getByText("CS2", { exact: true })).toBeVisible();
    expect(await cards.first().boundingBox()).toEqual(first);
    await cards.first().tap({ position: { x: 25, y: 25 } });
    await expect(cs2).toBeChecked();
    await expect(valorant).not.toBeChecked();
  });
});
